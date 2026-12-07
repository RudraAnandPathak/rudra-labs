import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { DISC_COLORS } from "../lib/colors";
import { compact, fmt } from "../lib/format";
import type { Card } from "../lib/shared/types";

interface Pts { x: Float32Array; y: Float32Array; k: Uint8Array; n: number }

function useMap(corpus: ReturnType<typeof useCorpus>) {
  const [pts, setPts] = useState<Pts | null>(null);
  useEffect(() => {
    if (!corpus) return; let alive = true;
    corpus.ds.bin("/data/map/points.bin").then(buf => {
      const a = new Int16Array(buf); const n = a.length / 3; const x = new Float32Array(n), y = new Float32Array(n), k = new Uint8Array(n);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < n; i++) { const px = a[i * 3], py = a[i * 3 + 1]; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); k[i] = a[i * 3 + 2]; }
      const sx = x1 - x0 || 1, sy = y1 - y0 || 1;
      for (let i = 0; i < n; i++) { x[i] = (a[i * 3] - x0) / sx; y[i] = (a[i * 3 + 1] - y0) / sy; }
      if (alive) setPts({ x, y, k, n });
    }).catch(() => { /* the hero degrades to plain text */ });
    return () => { alive = false; };
  }, [corpus]);
  return pts;
}

export default function Home() {
  const corpus = useCorpus(); const nav = useNavigate(); const pts = useMap(corpus);
  const cv = useRef<HTMLCanvasElement>(null); const box = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState<Set<number>>(new Set()); const [q, setQ] = useState(""); const [status, setStatus] = useState("");
  const [hover, setHover] = useState<{ card: Card; px: number; py: number } | null>(null);
  const view = useRef({ w: 0, h: 0, mx: 0, my: 0, mapW: 0, mapH: 0, ox: 0, oy: 0 });
  const [disc, setDisc] = useState<number | null>(null);

  const layout = () => { const v = view.current; v.mapW = v.w * (v.w > 900 ? 0.62 : 1); v.mapH = v.h * (v.w > 900 ? 0.92 : 0.62); v.ox = v.w - v.mapW - (v.w > 900 ? v.w * 0.02 : 0); v.oy = v.w > 900 ? v.h * 0.04 : v.h * 0.38; };

  useEffect(() => {
    const c = cv.current, b = box.current; if (!c || !b || !pts) return;
    const ctx = c.getContext("2d")!; let raf = 0; let t0 = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resize = () => { const r = b.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2); c.width = r.width * dpr; c.height = r.height * dpr; c.style.width = r.width + "px"; c.style.height = r.height + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); view.current.w = r.width; view.current.h = r.height; layout(); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(b);
    const draw = (t: number) => {
      const v = view.current; ctx.clearRect(0, 0, v.w, v.h); const tt = (t - t0) / 1000; const anyLit = lit.size > 0;
      const px = (i: number) => v.ox + pts.x[i] * v.mapW + (reduce ? 0 : Math.sin(tt * 0.3 + pts.y[i] * 9) * 1.2) + (v.mx ? (v.mx - v.w / 2) * 0.006 * (pts.k[i] % 3 + 1) : 0);
      const py = (i: number) => v.oy + (1 - pts.y[i]) * v.mapH + (reduce ? 0 : Math.cos(tt * 0.25 + pts.x[i] * 9) * 1.2) + (v.my ? (v.my - v.h / 2) * 0.006 * (pts.k[i] % 3 + 1) : 0);
      for (let i = 0; i < pts.n; i++) {
        const on = anyLit ? lit.has(i) : true; const dim = disc !== null && pts.k[i] !== disc;
        if (on && !dim) { ctx.globalAlpha = anyLit ? 0 : 0.62; }
        else ctx.globalAlpha = anyLit ? 0.08 : (dim ? 0.07 : 0.5);
        if (anyLit && on) continue;
        ctx.fillStyle = DISC_COLORS[pts.k[i]] ?? "#8189ad"; ctx.fillRect(px(i), py(i), 1.6, 1.6);
      }
      if (anyLit) for (const i of lit) { ctx.globalAlpha = 0.18; ctx.fillStyle = DISC_COLORS[pts.k[i]]; ctx.beginPath(); ctx.arc(px(i), py(i), 7, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(px(i), py(i), 2.6, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1; if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw(performance.now()); if (!reduce) raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [pts, lit, disc]);

  const onMove = (e: React.PointerEvent) => {
    const v = view.current, r = box.current!.getBoundingClientRect(); v.mx = e.clientX - r.left; v.my = e.clientY - r.top;
    if (!pts || !corpus) return; let best = -1, bd = 14 * 14;
    for (let i = 0; i < pts.n; i++) { const dx = v.ox + pts.x[i] * v.mapW - v.mx, dy = v.oy + (1 - pts.y[i]) * v.mapH - v.my; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    if (best < 0) { setHover(null); return; }
    corpus.card(best).then(card => card && setHover({ card, px: v.mx, py: v.my }));
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!corpus || !q.trim()) return; setStatus("Searching…");
    const r = await corpus.search({ q: q.trim(), mode: "hybrid", pageSize: 100 });
    setLit(new Set(r.hits.map(h => h.id))); setStatus(r.total ? `${fmt(r.total)} matching papers. Top ${r.hits.length} are lit on the map.` : "No matches in the index.");
  };
  const m = corpus?.manifest;
  const stats = useMemo(() => m ? [["Works indexed", fmt(m.counts.works)], ["Citation links in index", fmt(m.counts.internalEdges)], ["Authors", compact(m.counts.authors)], ["Institutions", compact(m.counts.institutions)], ["Search terms", compact(m.counts.vocabulary)], ["Disciplines", String(m.disciplines.length)]] : [], [m]);

  return (
    <>
      <section ref={box} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="relative min-h-[88vh] overflow-hidden border-b border-line md:min-h-[82vh]">
        <canvas ref={cv} className="absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#050712_0%,#050712cc_32%,transparent_62%)] max-md:bg-[linear-gradient(180deg,#050712_0%,#050712d9_45%,transparent_75%)]" />
        <div className="relative mx-auto flex min-h-[88vh] max-w-[1600px] flex-col justify-center px-5 py-16 md:min-h-[82vh]">
          <div className="max-w-xl">
            <div className="eyebrow">Rudra Labs · Project 07</div>
            <h1 className="mt-3 text-5xl leading-[1.02] md:text-7xl">Neuro<span className="text-violet2">Scope</span></h1>
            <p className="mt-3 font-serif text-xl text-bright md:text-2xl">Discover Knowledge. Connect Ideas. Explore Science.</p>
            <p className="mt-4 text-[15px] leading-relaxed text-mute">Each dot is a real paper from the index, placed by the words it uses and coloured by discipline. Search to see where a topic sits. Neighbouring dots share vocabulary; they are not necessarily connected by citation.</p>
            <form onSubmit={submit} className="pointer-events-auto mt-6 flex gap-2" role="search"><label htmlFor="hq" className="sr-only">Search and highlight on the map</label>
              <input id="hq" className="input text-base" placeholder="Try “CRISPR”, “dark matter”, “transformer”…" value={q} onChange={e => setQ(e.target.value)} maxLength={200} />
              <button className="btn btn-primary" type="submit" disabled={!corpus}>Light up</button></form>
            <div className="mt-2 min-h-5 text-xs text-cyan2" role="status">{status}</div>
            <div className="pointer-events-auto mt-4 flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={() => nav(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search")}>Open full search</button>
              <Link className="btn" to="/dashboard">Dashboard</Link><Link className="btn" to="/graph">Knowledge graph</Link>
              {lit.size > 0 && <button className="btn" onClick={() => { setLit(new Set()); setStatus(""); }}>Clear map</button>}
            </div>
          </div>
          {m && <div className="pointer-events-auto mt-10 flex flex-wrap gap-1.5 md:absolute md:bottom-5 md:right-5 md:max-w-[62%] md:justify-end" role="group" aria-label="Filter map by discipline">
            {m.disciplines.map((d, i) => <button key={d.slug} className={`chip ${disc === i ? "chip-on" : ""}`} aria-pressed={disc === i} onClick={() => setDisc(disc === i ? null : i)}><span className="h-2 w-2 rounded-full" style={{ background: DISC_COLORS[i] }} />{d.label}</button>)}</div>}
          {hover && <div className="pointer-events-none absolute z-10 max-w-xs rounded-lg border border-line2 bg-panel/95 p-3 text-xs shadow-xl" style={{ left: Math.min(hover.px + 14, view.current.w - 300), top: Math.max(hover.py - 10, 8) }}>
            <div className="font-serif text-sm text-bright">{hover.card.t}</div><div className="mt-1 text-mute">{hover.card.y} · {m?.disciplines[hover.card.k]?.label}</div></div>}
          {!pts && <div className="absolute bottom-6 right-6 text-xs text-dim" role="status">Loading map…</div>}
        </div>
      </section>

      <main id="main" className="mx-auto max-w-[1280px] px-5 pb-20">
        <section aria-label="Index statistics" className="-mt-px grid grid-cols-2 gap-px overflow-hidden rounded-b-2xl border border-t-0 border-line bg-line md:grid-cols-6">
          {stats.map(([l, v]) => <div key={l} className="bg-ink p-4"><div className="mono text-2xl text-bright">{v}</div><div className="mt-1 text-xs text-mute">{l}</div></div>)}
          {!m && <div className="col-span-full bg-ink p-4 text-sm text-mute">Loading index statistics…</div>}
        </section>
        <p className="mt-3 text-xs text-dim">These counts describe this index, a sample of open-access English-language works with abstracts. They are not the size of science. Global totals are on the <Link to="/observatory">Data Observatory</Link>, labelled separately.</p>

        <h2 className="mt-14 text-3xl">What you can do here</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TILES.map(([to, t, d]) => <Link key={to} to={to} className="panel group p-5 hover:border-violet2 hover:no-underline"><div className="font-serif text-xl text-bright group-hover:text-cyan2">{t}</div><p className="mt-2 text-sm leading-relaxed text-mute">{d}</p></Link>)}
        </div>
        <div className="mt-12 panel p-6"><h2 className="text-2xl">How NeuroScope treats claims</h2>
          <div className="mt-4 grid gap-5 text-sm leading-relaxed text-mute md:grid-cols-3">
            <p><b className="text-silver">A paper is a claim, not a verdict.</b> Findings are shown as what the authors report, quoted from the abstract, with the study type and caveats beside them.</p>
            <p><b className="text-silver">Attention is not quality.</b> Citation counts and trend volumes show interest. NeuroScope never turns them into a ranking of correctness or a "breakthrough" label.</p>
            <p><b className="text-silver">Every number has a source.</b> Index counts, global counts and verification checks are labelled separately, with retrieval dates, on the <Link to="/methodology">Methodology</Link> page.</p>
          </div></div>
      </main>
    </>
  );
}
const TILES: [string, string, string][] = [
  ["/search", "NeuroSearch", "Keyword, LSA-semantic or hybrid search with filters and a clear reason for every result."],
  ["/graph", "Knowledge graph", "Papers, authors, concepts and institutions as an interactive network; citations and similarity drawn differently."],
  ["/citations", "Citation explorer", "Trace what a paper cites and what cites it, build lineages, and compare citation timelines."],
  ["/fields", "Field intelligence", "Thirteen disciplines with transparent classification rules and per-field structure."],
  ["/trends", "Trend detection", "Growth, decline and emerging topics from real global counts, with statistical tests and honest labels."],
  ["/compare", "Comparison lab", "Put papers side by side: methods, samples, findings and where the reported results actually conflict."],
  ["/concepts", "Concept explorer", "Plain-language concept pages with their evidence status, related ideas and key papers."],
  ["/timeline", "Research timeline", "Verified milestones, separating discovery from publication."],
  ["/assistant", "Research assistant", "Questions answered only from retrieved papers, with numbered citations you can open."],
  ["/reports", "Report studio", "Compile a sourced report and export it as PDF or Word."],
  ["/observatory", "Data observatory", "Where the data comes from, its licences, its gaps and its validation results."],
  ["/methodology", "Methodology", "Exactly how search, classification, graphs and trends work, and where they fall short."],
];
