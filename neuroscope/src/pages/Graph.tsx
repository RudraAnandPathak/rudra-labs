import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import fcose from "cytoscape-fcose";
import { useCorpus } from "../lib/CorpusContext";
import { DEFAULT_LAYERS, EDGE_MEANING, addPapers, emptyModel, papersOf, pid, seedInfluential, toCsv, type GNode, type Layers, type Model } from "../lib/graphModel";
import { Graph as G } from "../lib/citations";
import { DISC_COLORS, KIND_COLORS } from "../lib/colors";
import { download, fmt } from "../lib/format";
import { Callout, ErrorBox, Loading, Page, PageHeader, Tag } from "../components/ui";
import { BasketButton } from "../components/BasketButton";

cytoscape.use(fcose);

const KIND_SHAPE = { paper: "ellipse", author: "diamond", institution: "round-rectangle", topic: "hexagon" } as const;
function styleSheet(labels: boolean): cytoscape.StylesheetJson {
  return [
    { selector: "node", style: { "background-color": (e: cytoscape.NodeSingular) => e.data("color"), width: "data(size)", height: "data(size)", shape: (e: cytoscape.NodeSingular) => KIND_SHAPE[e.data("kind") as keyof typeof KIND_SHAPE], label: labels ? "data(short)" : "", "font-size": 12, color: "#c8d0e6", "text-valign": "bottom", "text-margin-y": 3, "text-wrap": "ellipsis", "text-max-width": "90px", "text-outline-width": 2, "text-outline-color": "#050712", "min-zoomed-font-size": 5, "border-width": 1, "border-color": "#050712" } },
    { selector: "node[kind != 'paper']", style: { width: 14, height: 14, label: "data(short)" } },
    { selector: "edge", style: { width: 1, "line-color": "#3a4382", opacity: 0.7, "curve-style": "haystack", "haystack-radius": 0 } },
    { selector: "edge[kind = 'cites']", style: { "line-color": "#8b5cf6", "target-arrow-color": "#8b5cf6", "target-arrow-shape": "triangle", "arrow-scale": 0.7, "curve-style": "bezier", width: 1.2 } },
    { selector: "edge[kind = 'similar']", style: { "line-color": "#22d3ee", "line-style": "dashed", opacity: 0.55, "curve-style": "bezier" } },
    { selector: "edge[kind = 'authored'], edge[kind = 'affiliated'], edge[kind = 'topic']", style: { "line-color": "#46508f", opacity: 0.45 } },
    { selector: ".dim", style: { opacity: 0.12 } },
    { selector: ".hit", style: { "border-width": 3, "border-color": "#22d3ee", label: "data(short)", "z-index": 99 } },
    { selector: ":selected", style: { "border-width": 4, "border-color": "#fff", label: "data(short)", "z-index": 100 } },
    { selector: ".hidden", style: { display: "none" } },
  ] as cytoscape.StylesheetJson;
}
const toEl = (n: GNode, disc: number | undefined): ElementDefinition => ({ group: "nodes", data: { id: n.id, kind: n.kind, label: n.label, short: n.label.length > 34 ? n.label.slice(0, 32) + "…" : n.label, size: n.size ?? 14, color: n.kind === "paper" ? DISC_COLORS[n.disc ?? 0] : KIND_COLORS[n.kind], year: n.year ?? null, cites: n.cites ?? null, d: disc ?? null }, classes: "" });

export default function GraphPage() {
  const corpus = useCorpus(); const [sp, setSp] = useSearchParams();
  const host = useRef<HTMLDivElement>(null); const cy = useRef<Core | null>(null); const model = useRef<Model>(emptyModel());
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS); const [cap, setCap] = useState(() => { const v = Number(sp.get("cap")); return Number.isInteger(v) && v >= 50 && v <= 1500 ? v : 250; });
  const [labels, setLabels] = useState(true); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<GNode | null>(null); const [counts, setCounts] = useState({ n: 0, e: 0, truncated: false }); const [find, setFind] = useState("");
  const [seedText, setSeedText] = useState(sp.get("q") ?? ""); const [info, setInfo] = useState(""); const [yr, setYr] = useState<[number, number]>([1900, 2100]);
  const [selDetail, setSelDetail] = useState<{ cites: number | null; internalIn: number; internalOut: number; pr: number | null } | null>(null);

  const refresh = useCallback((fit: boolean) => {
    const c = cy.current; if (!c) return; const m = model.current;
    const have = new Set(c.nodes().map(n => n.id()));
    const els: ElementDefinition[] = [];
    for (const n of m.nodes.values()) if (!have.has(n.id)) els.push(toEl(n, n.disc));
    for (const e of m.edges.values()) if (!c.getElementById(e.id).length && m.nodes.has(e.source) && m.nodes.has(e.target)) els.push({ group: "edges", data: { id: e.id, source: e.source, target: e.target, kind: e.kind } });
    if (!els.length && !fit) return;
    c.batch(() => { c.add(els); });
    const big = m.nodes.size > 600;
    c.layout({ name: "fcose", quality: big ? "draft" : "default", randomize: !have.size, animate: !big && m.nodes.size < 300, animationDuration: 500, fit, padding: 40, nodeSeparation: 90, idealEdgeLength: 70, nodeRepulsion: 6500, numIter: big ? 800 : 2500 } as cytoscape.LayoutOptions).run();
    setCounts({ n: m.nodes.size, e: m.edges.size, truncated: m.truncated });
  }, []);

  // mount cytoscape once
  useEffect(() => {
    if (!host.current) return;
    const c = cytoscape({ container: host.current, style: styleSheet(true), wheelSensitivity: 0.25, minZoom: 0.05, maxZoom: 4, textureOnViewport: true, hideEdgesOnViewport: false, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
    cy.current = c; (window as unknown as { __cy?: Core }).__cy = c;
    c.on("tap", "node", e => { const n = model.current.nodes.get(e.target.id()); setSel(n ?? null); });
    c.on("tap", e => { if (e.target === c) setSel(null); });
    c.on("mouseover", "node", e => { e.target.addClass("hit"); }); c.on("mouseout", "node", e => { e.target.removeClass("hit"); });
    return () => { c.destroy(); cy.current = null; };
  }, []);
  useEffect(() => { cy.current?.style(styleSheet(labels)); }, [labels]);

  const build = useCallback(async (seeds: number[], reset: boolean, expandDepth = 0) => {
    if (!corpus) return; setBusy(true); setErr(null);
    try {
      if (reset) { model.current = emptyModel(); cy.current?.elements().remove(); setSel(null); }
      let ids = seeds;
      if (expandDepth > 0) { const g = new G(corpus); const set = new Set<number>(); for (const s of seeds) { const r = await g.expand(s, expandDepth, "both", cap); r.nodes.forEach((_, k) => set.add(k)); } ids = [...set]; }
      await addPapers(corpus, model.current, ids, layers, cap); refresh(reset);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }, [corpus, layers, cap, refresh]);

  // initial seed from the URL
  const started = useRef(false);
  useEffect(() => {
    if (!corpus || started.current) return; started.current = true;
    (async () => {
      const paper = sp.get("paper"), q = sp.get("q"), disc = sp.get("disc");
      if (paper && /^\d+$/.test(paper)) { setInfo(`Neighbourhood of paper ${paper}: what it cites and what cites it, within the index.`); await build([Number(paper)], true, 1); }
      else if (q) { const r = await corpus.search({ q, mode: "hybrid", pageSize: 30 }); setInfo(`Top ${r.hits.length} results for “${q}” and the citations among them.`); await build(r.hits.map(h => h.id), true); }
      else { const di = disc ? corpus.manifest.disciplines.findIndex(d => d.slug === disc) : -1; const s = await seedInfluential(corpus, 90, di >= 0 ? di : undefined);
        setInfo(`${di >= 0 ? corpus.manifest.disciplines[di].label + ": " : ""}the 90 papers with the highest PageRank in the in-index citation graph. PageRank reflects position in this sample's citations, not scientific quality.`); await build(s, true); }
    })();
  }, [corpus, sp, build]);

  // layer toggles add edges / attribute nodes to what is already shown
  const firstLayers = useRef(true);
  useEffect(() => { if (firstLayers.current) { firstLayers.current = false; return; } if (!corpus || !model.current.nodes.size) return;
    const papers = [...model.current.nodes.values()].filter(n => n.kind === "paper").map(n => n.doc!);
    // remove layer-specific items that are now switched off
    const m = model.current;
    for (const [k, e] of [...m.edges]) { const off = (e.kind === "similar" && !layers.similarity) || (e.kind === "cites" && !layers.citations) || (e.kind === "authored" && !layers.authors) || (e.kind === "affiliated" && !layers.institutions) || (e.kind === "topic" && !layers.topics); if (off) m.edges.delete(k); }
    for (const [k, n] of [...m.nodes]) { if ((n.kind === "author" && !layers.authors) || (n.kind === "institution" && !layers.institutions) || (n.kind === "topic" && !layers.topics)) m.nodes.delete(k); }
    cy.current?.elements().filter(el => !(m.nodes.has(el.id()) || m.edges.has(el.id()))).remove();
    setBusy(true); addPapers(corpus, m, papers, layers, cap).then(() => refresh(false)).finally(() => setBusy(false));
  }, [layers]); // eslint-disable-line react-hooks/exhaustive-deps

  // find / year filter
  useEffect(() => {
    const c = cy.current; if (!c) return; const t = find.trim().toLowerCase();
    c.batch(() => {
      c.elements().removeClass("dim hit hidden");
      c.nodes().forEach(n => { const y = n.data("year"); if (y !== null && (y < yr[0] || y > yr[1])) n.addClass("hidden"); });
      c.edges().forEach(e => { if (e.source().hasClass("hidden") || e.target().hasClass("hidden")) e.addClass("hidden"); });
      if (t) { const hits = c.nodes().filter(n => !n.hasClass("hidden") && String(n.data("label")).toLowerCase().includes(t)); c.elements().not(hits).addClass("dim"); hits.addClass("hit"); }
    });
  }, [find, yr, counts]);

  // selection details
  useEffect(() => {
    setSelDetail(null); if (!corpus || !sel || sel.kind !== "paper") return; let alive = true; const g = new G(corpus);
    Promise.all([g.refs(sel.doc!), g.citedBy(sel.doc!), g.pagerank()]).then(([r, ci, pr]) => alive && setSelDetail({ cites: sel.cites ?? null, internalOut: r.r.length, internalIn: ci.length, pr: pr[sel.doc!] ?? null }));
    return () => { alive = false; };
  }, [sel, corpus]);

  const expand = async () => { if (!sel || !corpus) return; setBusy(true);
    try { if (sel.kind === "paper") { const r = await new G(corpus).expand(sel.doc!, 1, "both", cap); await addPapers(corpus, model.current, [...r.nodes.keys()], layers, cap); }
      else { const ps = await papersOf(corpus, sel, 12); await addPapers(corpus, model.current, ps, layers, cap); model.current.edges.set(`x${sel.id}`, { id: `x${sel.id}`, source: sel.id, target: pid(ps[0] ?? 0), kind: sel.kind === "author" ? "authored" : sel.kind === "institution" ? "affiliated" : "topic" });
        for (const p of ps) { const id = `${sel.kind[0]}${sel.id}>${p}`; if (model.current.nodes.has(pid(p))) model.current.edges.set(id, { id, source: sel.id, target: pid(p), kind: sel.kind === "author" ? "authored" : sel.kind === "institution" ? "affiliated" : "topic" }); } }
      refresh(false); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  const hide = () => { if (!sel) return; model.current.nodes.delete(sel.id); for (const [k, e] of [...model.current.edges]) if (e.source === sel.id || e.target === sel.id) model.current.edges.delete(k); cy.current?.getElementById(sel.id).remove(); setSel(null); setCounts(c => ({ ...c, n: model.current.nodes.size, e: model.current.edges.size })); };
  const submitSeed = async (e: FormEvent) => { e.preventDefault(); if (!corpus || !seedText.trim()) return; setSp({ q: seedText.trim() }); started.current = false; };
  const png = () => { const c = cy.current; if (!c) return; download("neuroscope-graph.png", fetchBlob(c.png({ full: true, scale: 2, bg: "#050712", output: "base64uri" })), "image/png"); };
  const exportJson = () => { const m = model.current; download("neuroscope-graph.json", JSON.stringify({ generated: new Date().toISOString(), source: "NeuroScope index (OpenAlex, arXiv, Europe PMC)", meaning: EDGE_MEANING, nodes: [...m.nodes.values()], edges: [...m.edges.values()] }, null, 1), "application/json"); };
  const exportCsv = () => { const c = toCsv(model.current); download("neuroscope-graph-nodes.csv", c.nodes, "text/csv"); setTimeout(() => download("neuroscope-graph-edges.csv", c.edges, "text/csv"), 250); };

  if (!corpus) return <Page><Loading label="Loading the research index" /></Page>;
  const L = (k: keyof Layers, label: string, color: string) => <label className="flex items-center gap-2 text-sm text-silver"><input type="checkbox" checked={layers[k]} onChange={e => setLayers(s => ({ ...s, [k]: e.target.checked }))} /><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</label>;

  return (
    <>
      <PageHeader eyebrow="Scientific knowledge graph" title="Explore how papers, people and ideas connect">
        Click a node for details, expand it to discover neighbours, and switch layers on and off. Solid violet arrows are real citations; dashed cyan lines are shared vocabulary only.
      </PageHeader>
      <Page wide>
        <div className="mx-auto grid max-w-[1600px] gap-4 xl:grid-cols-[280px_1fr_320px]">
          <aside className="panel flex flex-col gap-4 p-4" aria-label="Graph controls">
            <form onSubmit={submitSeed}><label className="eyebrow" htmlFor="gs">Start from a topic</label>
              <div className="mt-2 flex gap-2"><input id="gs" className="input" value={seedText} maxLength={200} onChange={e => setSeedText(e.target.value)} placeholder="e.g. CRISPR" /><button className="btn" type="submit">Go</button></div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs"><button type="button" className="chip" onClick={() => { setSp({}); started.current = false; setSeedText(""); }}>Most influential</button>
                {corpus.manifest.disciplines.slice(0, 6).map(d => <button type="button" key={d.slug} className="chip" onClick={() => { setSp({ disc: d.slug }); started.current = false; }}>{d.label}</button>)}</div></form>
            <fieldset><legend className="eyebrow">Layers</legend><div className="mt-2 flex flex-col gap-1.5">
              {L("citations", "Citations (cites →)", "#8b5cf6")}{L("similarity", "Semantic similarity (dashed)", "#22d3ee")}{L("authors", "Authors", KIND_COLORS.author)}{L("institutions", "Institutions", KIND_COLORS.institution)}{L("topics", "Topics", KIND_COLORS.topic)}</div></fieldset>
            <label className="text-sm text-silver"><span className="eyebrow block">Node limit: {cap}</span><input type="range" min={50} max={1500} step={50} value={cap} onChange={e => setCap(Number(e.target.value))} className="mt-2 w-full" /><span className="text-xs text-dim">Large graphs draw in simplified mode and may take a few seconds to lay out.</span></label>
            <div><label className="eyebrow" htmlFor="gf">Find in graph</label><input id="gf" className="input mt-2" value={find} onChange={e => setFind(e.target.value)} placeholder="Highlight nodes by name" /></div>
            <div><span className="eyebrow">Years shown</span><div className="mt-2 grid grid-cols-2 gap-2"><input aria-label="From year" className="input" inputMode="numeric" placeholder="from" onChange={e => setYr(([, b]) => [/^\d{4}$/.test(e.target.value) ? Number(e.target.value) : 1900, b])} /><input aria-label="To year" className="input" inputMode="numeric" placeholder="to" onChange={e => setYr(([a]) => [a, /^\d{4}$/.test(e.target.value) ? Number(e.target.value) : 2100])} /></div></div>
            <label className="flex items-center gap-2 text-sm text-silver"><input type="checkbox" checked={labels} onChange={e => setLabels(e.target.checked)} />Show labels</label>
            <div className="grid grid-cols-3 gap-2"><button className="btn justify-center" onClick={() => cy.current?.fit(undefined, 40)}>Fit</button><button className="btn justify-center" aria-label="Zoom in" onClick={() => cy.current?.zoom({ level: (cy.current.zoom() || 1) * 1.3, renderedPosition: { x: host.current!.clientWidth / 2, y: host.current!.clientHeight / 2 } })}>＋</button><button className="btn justify-center" aria-label="Zoom out" onClick={() => cy.current?.zoom({ level: (cy.current.zoom() || 1) / 1.3, renderedPosition: { x: host.current!.clientWidth / 2, y: host.current!.clientHeight / 2 } })}>－</button></div>
            <button className="btn justify-center" onClick={() => refresh(true)}>Re-run layout</button>
            <div className="border-t border-line pt-3"><span className="eyebrow">Export</span><div className="mt-2 grid grid-cols-3 gap-2"><button className="btn justify-center" onClick={png}>PNG</button><button className="btn justify-center" onClick={exportJson}>JSON</button><button className="btn justify-center" onClick={exportCsv}>CSV</button></div></div>
          </aside>

          <section aria-label="Graph canvas" className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute" role="status"><span><b className="mono text-silver">{fmt(counts.n)}</b> nodes · <b className="mono text-silver">{fmt(counts.e)}</b> edges</span>{busy && <span className="text-cyan2">working…</span>}{counts.truncated && <span className="text-amber">Limited to {cap} nodes; raise the limit to see more.</span>}</div>
            {info && <p className="mb-2 text-xs text-dim">{info}</p>}
            {err && <ErrorBox message={err} />}
            <div className="relative h-[68vh] min-h-[420px] overflow-hidden rounded-2xl border border-line bg-[radial-gradient(ellipse_at_center,#0b1030,#050712)]">
              <div ref={host} className="h-full w-full" role="img" aria-label={`Interactive network of ${counts.n} nodes and ${counts.e} edges. The node list and details are available in the side panel and in the exports.`} />
              {counts.n === 0 && !busy && !err && <div className="absolute inset-0 grid place-items-center text-sm text-mute">No papers to draw for this selection.</div>}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute" aria-label="Legend">
              <span><b className="text-violet2">→</b> citation (citing → cited)</span><span><b className="text-cyan2">- - -</b> similar wording, not a citation</span><span>● paper (size = citations, colour = discipline)</span><span style={{ color: KIND_COLORS.author }}>◆ author</span><span style={{ color: KIND_COLORS.institution }}>▢ institution</span><span style={{ color: KIND_COLORS.topic }}>⬡ topic</span></div>
          </section>

          <aside className="panel h-fit p-4 text-sm" aria-label="Selection details" aria-live="polite">
            {!sel ? <><div className="eyebrow">Details</div><p className="mt-2 text-mute">Select a node to see what it is, how it connects, and to expand its neighbourhood.</p>
              <div className="mt-4"><Callout title="Reading the graph">Position comes from a force layout: closeness shows connection density in what is drawn, not similarity of meaning. Size shows citation counts, which reflect attention rather than quality.</Callout></div></>
              : <><div className="eyebrow">{sel.kind}</div><h2 className="mt-1 text-xl leading-snug">{sel.label}</h2>
                {sel.kind === "paper" && <div className="mt-3 flex flex-col gap-2 text-mute">
                  <div><Tag color={DISC_COLORS[sel.disc ?? 0]}>{corpus.manifest.disciplines[sel.disc ?? 0]?.label}</Tag> <span className="mono">{sel.year}</span></div>
                  <div>Citations (provider): <b className="mono text-silver">{sel.cites === null || sel.cites === undefined ? "n/a" : fmt(sel.cites)}</b></div>
                  {selDetail && <><div>Cites in index: <b className="mono text-silver">{selDetail.internalOut}</b></div><div>Cited by in index: <b className="mono text-silver">{selDetail.internalIn}</b></div>{selDetail.pr !== null && <div>PageRank (in-index): <b className="mono text-silver">{selDetail.pr.toFixed(2)}</b></div>}</>}
                  <div className="mt-1 flex flex-wrap gap-2"><Link className="btn" to={`/paper/${sel.doc}`}>Open paper</Link><BasketButton id={sel.doc!} /></div></div>}
                {sel.kind !== "paper" && <p className="mt-2 text-mute">{EDGE_MEANING[sel.kind === "author" ? "authored" : sel.kind === "institution" ? "affiliated" : "topic"]}</p>}
                <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={expand} disabled={busy}>Expand neighbours</button><button className="btn" onClick={hide}>Hide node</button></div>
                {sel.kind === "paper" && <button className="mt-2 text-xs text-violet2 hover:underline" onClick={() => { setSp({ paper: String(sel.doc) }); started.current = false; }}>Re-centre graph on this paper</button>}</>}
          </aside>
        </div>
      </Page>
    </>
  );
}
function fetchBlob(uri: string): Blob { const [h, b] = uri.split(","); const mime = /:(.*?);/.exec(h)?.[1] ?? "image/png"; const bin = atob(b); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }); }
