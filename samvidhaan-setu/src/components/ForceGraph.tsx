import { useEffect, useRef, useState } from 'react';
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';

export interface GNode extends SimulationNodeDatum { id: string; label: string; group: string; r?: number; href?: string }
export interface GLink { source: string; target: string }
const COLORS: Record<string, string> = { focus: '#c9741c', article: '#0b1b3a', case: '#1f7a4d', other: '#7a8299' };

export function ForceGraph({ nodes, links, onOpen, label }: { nodes: GNode[]; links: GLink[]; onOpen: (n: GNode) => void; label: string }) {
  const [pos, setPos] = useState<{ id: string; x: number; y: number }[]>([]);
  const [edges, setEdges] = useState<{ a: string; b: string }[]>([]);
  const [t, setT] = useState({ x: 0, y: 0, k: 1 });
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const ns: GNode[] = nodes.map((n) => ({ ...n }));
    const ids = new Set(ns.map((n) => n.id));
    const ls: SimulationLinkDatum<GNode>[] = links.filter((l) => ids.has(l.source) && ids.has(l.target)).map((l) => ({ source: l.source, target: l.target }));
    const sim = forceSimulation(ns).force('link', forceLink<GNode, SimulationLinkDatum<GNode>>(ls).id((d) => d.id).distance(60).strength(0.4)).force('charge', forceManyBody().strength(-90)).force('center', forceCenter(450, 280)).force('collide', forceCollide<GNode>().radius((d) => (d.r ?? 8) + 4)).stop();
    // Run to a settled layout without animating, so the page is stable and cheap to render.
    for (let i = 0; i < 220; i++) sim.tick();
    setPos(ns.map((n) => ({ id: n.id, x: n.x ?? 0, y: n.y ?? 0 })));
    setEdges(ls.map((l) => ({ a: (l.source as GNode).id, b: (l.target as GNode).id })));
    return () => { sim.stop(); };
  }, [nodes, links]);
  useEffect(() => {
    if (!svg.current) return;
    const sel = select(svg.current);
    const z = zoom<SVGSVGElement, unknown>().scaleExtent([0.4, 4]).on('zoom', (e) => setT({ x: e.transform.x, y: e.transform.y, k: e.transform.k }));
    sel.call(z); sel.call(z.transform, zoomIdentity);
    return () => { sel.on('.zoom', null); };
  }, [nodes]);
  const p = new Map(pos.map((n) => [n.id, n]));
  return (
    <svg ref={svg} className="graph" viewBox="0 0 900 560" role="img" aria-label={label}>
      <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
        {edges.map((e, i) => { const a = p.get(e.a), b = p.get(e.b); return a && b ? <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#b9ae92" strokeWidth={1} /> : null; })}
        {nodes.map((n) => { const q = p.get(n.id); if (!q) return null; return (
          <g key={n.id} transform={`translate(${q.x},${q.y})`} tabIndex={0} role="link" aria-label={n.label} style={{ cursor: 'pointer' }} onClick={() => onOpen(n)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(n); }}>
            <circle r={n.r ?? 8} fill={COLORS[n.group] ?? COLORS.other} stroke="#fff" strokeWidth={1.5} />
            <text x={(n.r ?? 8) + 3} y={4}>{n.label}</text>
          </g>); })}
      </g>
    </svg>
  );
}
