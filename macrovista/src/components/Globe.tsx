import { useEffect, useMemo, useRef } from 'react';
import { geoCentroid, geoContains, geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import { reducedMotion } from './motion';

export type Shapes = GeoJSON.FeatureCollection<GeoJSON.Geometry, { iso3: string; name: string }>;
/** A real trade flow between two countries (partner shares come from reported WITS data). Direction: `from` sells to `to`. */
export interface Route { from: string; to: string; share: number; kind: 'export' | 'import' }
const EXP = [56, 211, 245], IMP = [245, 181, 68];
const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/**
 * Interactive orthographic globe on a 2D canvas (d3-geo, no 3D library). Draws real country boundaries and animated arcs for the supplied routes.
 * Arc ends are country centres (centroids of the boundary polygons), not ports. Drag to rotate, click a country to select it.
 */
export function Globe({ shapes, selected, onSelect, routes, label, className = '' }: { shapes: Shapes; selected: string | null; onSelect: (iso: string) => void; routes: Route[]; label: string; className?: string }) {
  const wrap = useRef<HTMLDivElement | null>(null); const cv = useRef<HTMLCanvasElement | null>(null);
  const feats = useMemo(() => shapes.features.filter((f) => f.properties.iso3 !== 'ATA'), [shapes]);
  const centroid = useMemo(() => Object.fromEntries(feats.map((f) => [f.properties.iso3, geoCentroid(f) as [number, number]])), [feats]);
  const live = useRef({ selected, routes, onSelect }); live.current = { selected, routes, onSelect };
  const drawRef = useRef<((t: number) => void) | null>(null);
  const state = useRef({ rot: [-20, -18] as [number, number], target: null as [number, number] | null, drag: false, hover: null as string | null });

  // Turn to the selected country (smoothly unless motion is reduced).
  useEffect(() => { const c = selected ? centroid[selected] : null; if (!c) return; const t: [number, number] = [-c[0], Math.max(-55, Math.min(55, -c[1]))]; if (reducedMotion()) state.current.rot = t; else state.current.target = t; }, [selected, centroid]);

  useEffect(() => {
    const canvas = cv.current, box = wrap.current; if (!canvas || !box) return; const ctx = canvas.getContext('2d'); if (!ctx) return;
    const still = reducedMotion(); let raf = 0, visible = true, size = 0, dpr = 1, last = performance.now(); const st = state.current;
    const proj = geoOrthographic().clipAngle(90).precision(0.6); const path = geoPath(proj, ctx); const grat = geoGraticule10();
    const arcCache = new Map<string, (t: number) => [number, number]>();
    const arc = (a: string, b: string) => { const k = a + b; let f = arcCache.get(k); if (!f) { f = geoInterpolate(centroid[a], centroid[b]); arcCache.set(k, f); } return f; };
    const resize = () => { const r = box.getBoundingClientRect(); size = Math.max(200, Math.floor(r.width)); dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = size * dpr; canvas.height = size * dpr; canvas.style.height = `${size}px`; draw(performance.now()); };
    const front = (p: [number, number]) => geoDistance(p, [-st.rot[0], -st.rot[1]]) < Math.PI / 2 - 0.02;

    function draw(now: number) {
      const R = size * 0.42, cx = size / 2, cy = size / 2; ctx!.setTransform(dpr, 0, 0, dpr, 0, 0); ctx!.clearRect(0, 0, size, size);
      proj.translate([cx, cy]).scale(R).rotate([st.rot[0], st.rot[1], 0]);
      // atmosphere
      const g = ctx!.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.28); g.addColorStop(0, 'rgba(56,211,245,.30)'); g.addColorStop(0.45, 'rgba(120,110,255,.10)'); g.addColorStop(1, 'rgba(56,211,245,0)');
      ctx!.fillStyle = g; ctx!.beginPath(); ctx!.arc(cx, cy, R * 1.28, 0, Math.PI * 2); ctx!.fill();
      // ocean
      const o = ctx!.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R); o.addColorStop(0, '#12305a'); o.addColorStop(0.6, '#0a1c3b'); o.addColorStop(1, '#050d20');
      ctx!.beginPath(); path({ type: 'Sphere' }); ctx!.fillStyle = o; ctx!.fill();
      ctx!.beginPath(); path(grat); ctx!.strokeStyle = 'rgba(120,160,230,.10)'; ctx!.lineWidth = 0.6; ctx!.stroke();
      // land
      const sel = live.current.selected;
      for (const f of feats) {
        const iso = f.properties.iso3; const on = iso === sel; const hv = iso === st.hover;
        ctx!.beginPath(); path(f); ctx!.fillStyle = on ? 'rgba(56,211,245,.55)' : hv ? 'rgba(110,150,220,.55)' : '#1a3560'; ctx!.fill(); ctx!.strokeStyle = on ? '#9be9ff' : 'rgba(150,185,240,.35)'; ctx!.lineWidth = on ? 1.4 : 0.5; ctx!.stroke();
      }
      // rim light
      ctx!.beginPath(); ctx!.arc(cx, cy, R, 0, Math.PI * 2); ctx!.strokeStyle = 'rgba(150,225,255,.45)'; ctx!.lineWidth = 1.2; ctx!.stroke();
      // routes: soft glow line + a travelling point
      const T = (now / 1000) % 1e6;
      live.current.routes.forEach((r, i) => {
        if (!centroid[r.from] || !centroid[r.to]) return; const c = r.kind === 'export' ? EXP : IMP; const w = 0.9 + Math.min(2.6, r.share * 14);
        const pts: [number, number][] = []; const f = arc(r.from, r.to); for (let k = 0; k <= 48; k++) pts.push(f(k / 48));
        ctx!.beginPath(); path({ type: 'LineString', coordinates: pts }); ctx!.strokeStyle = rgba(c, 0.16); ctx!.lineWidth = w + 4; ctx!.stroke(); ctx!.strokeStyle = rgba(c, 0.85); ctx!.lineWidth = w; ctx!.stroke();
        for (const e of [r.from, r.to]) { const p = centroid[e]; if (front(p)) { const q = proj(p); if (q) { ctx!.beginPath(); ctx!.arc(q[0], q[1], e === sel ? 4 : 2.5, 0, Math.PI * 2); ctx!.fillStyle = e === sel ? '#ffffff' : rgba(c, 1); ctx!.fill(); } } }
        if (!still) { const t = (T * 0.16 + i * 0.173) % 1; const p = f(t); if (front(p)) { const q = proj(p); if (q) { ctx!.beginPath(); ctx!.arc(q[0], q[1], 3, 0, Math.PI * 2); ctx!.fillStyle = '#fff'; ctx!.shadowColor = rgba(c, 1); ctx!.shadowBlur = 10; ctx!.fill(); ctx!.shadowBlur = 0; } } }
      });
    }
    function frame(now: number) {
      const dt = Math.min(64, now - last); last = now;
      if (visible && !document.hidden) {
        if (st.target && !st.drag) { const dx = st.target[0] - st.rot[0], dy = st.target[1] - st.rot[1]; const k = 1 - Math.pow(0.002, dt / 1000); st.rot = [st.rot[0] + dx * k, st.rot[1] + dy * k]; if (Math.abs(dx) + Math.abs(dy) < 0.05) st.target = null; }
        else if (!st.drag && !live.current.selected) st.rot = [st.rot[0] + dt * 0.006, st.rot[1]];
        draw(now);
      }
      raf = requestAnimationFrame(frame);
    }
    // interaction
    let sx = 0, sy = 0, moved = 0;
    const down = (e: PointerEvent) => { st.drag = true; st.target = null; sx = e.clientX; sy = e.clientY; moved = 0; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (st.drag) { const dx = e.clientX - sx, dy = e.clientY - sy; sx = e.clientX; sy = e.clientY; moved += Math.abs(dx) + Math.abs(dy); st.rot = [st.rot[0] + dx * 0.4, Math.max(-75, Math.min(75, st.rot[1] - dy * 0.4))]; if (still) draw(performance.now()); return; }
      const r = canvas.getBoundingClientRect(); const ll = proj.invert?.([e.clientX - r.left, e.clientY - r.top]); const hit = ll ? feats.find((f) => geoContains(f, ll))?.properties.iso3 ?? null : null; if (hit !== st.hover) { st.hover = hit; canvas.style.cursor = hit ? 'pointer' : 'grab'; if (still) draw(performance.now()); }
    };
    const up = (e: PointerEvent) => { st.drag = false; if (moved < 5) { const r = canvas.getBoundingClientRect(); const ll = proj.invert?.([e.clientX - r.left, e.clientY - r.top]); const hit = ll ? feats.find((f) => geoContains(f, ll))?.properties.iso3 : undefined; if (hit) live.current.onSelect(hit); } };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointerleave', () => { st.hover = null; });
    drawRef.current = draw; const ro = new ResizeObserver(resize); ro.observe(box); const io = new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting); }); io.observe(box); resize();
    if (!still) raf = requestAnimationFrame(frame); else draw(performance.now());
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); };
  }, [feats, centroid]);

  // With reduced motion the canvas only repaints on interaction, so repaint when the selection or routes change.
  useEffect(() => { if (reducedMotion()) drawRef.current?.(performance.now()); }, [selected, routes]);

  return (
    <div ref={wrap} className={`relative aspect-square w-full ${className}`}>
      <canvas ref={cv} role="img" aria-label={label} className="block w-full cursor-grab touch-pan-y" style={{ touchAction: 'pan-y' }} />
    </div>
  );
}
