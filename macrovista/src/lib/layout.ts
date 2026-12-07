import { forceCollide, forceLink, forceManyBody, forceSimulation, forceRadial, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';

export interface LNode extends SimulationNodeDatum { id: string; r: number; center: boolean }
/** Deterministic ego-network layout: the centre is pinned, partners are placed on a ring by a fixed starting angle and the simulation is run to rest synchronously (no animation, same output every time). */
export function layoutEgo(ids: string[], values: number[], centerId: string, w: number, h: number): LNode[] {
  const max = Math.max(...values, 1);
  const nodes: LNode[] = [{ id: centerId, r: 26, center: true, x: w / 2, y: h / 2, fx: w / 2, fy: h / 2 }];
  const R = Math.min(w, h) * 0.38;
  ids.forEach((id, i) => {
    const a = (i / Math.max(1, ids.length)) * Math.PI * 2 - Math.PI / 2;
    nodes.push({ id, r: 8 + 16 * Math.sqrt(values[i] / max), center: false, x: w / 2 + R * Math.cos(a), y: h / 2 + R * Math.sin(a) });
  });
  const links: SimulationLinkDatum<LNode>[] = ids.map((id) => ({ source: centerId, target: id }));
  const sim = forceSimulation(nodes).randomSource(() => 0.5)
    .force('link', forceLink<LNode, SimulationLinkDatum<LNode>>(links).id((d) => d.id).distance(R).strength(0.15))
    .force('charge', forceManyBody().strength(-60))
    .force('radial', forceRadial<LNode>(R, w / 2, h / 2).strength(0.6))
    .force('collide', forceCollide<LNode>((d) => d.r + 6)).stop();
  for (let i = 0; i < 250; i++) sim.tick();
  const pad = 30;
  for (const n of nodes) { n.x = Math.min(w - pad, Math.max(pad, n.x ?? w / 2)); n.y = Math.min(h - pad, Math.max(pad, n.y ?? h / 2)); }
  return nodes;
}
