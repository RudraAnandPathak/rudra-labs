import { useEffect, useMemo, useRef, useState } from 'react';
import { geoOrthographic, geoNaturalEarth1, geoPath, geoGraticule10, geoDistance, type GeoProjection } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import land110 from 'world-atlas/land-110m.json';

/** Natural Earth land outlines (public domain), packaged by world-atlas (ISC). Modern coastlines — not historical borders. */
const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
export const LAND = feature(topo, topo.objects.land);
const GRAT = geoGraticule10();

export interface GeoPoint { id: string; lonlat: [number, number]; label: string; kind: string; color?: string; size?: number; halo?: boolean; href?: string }

const KIND_COLOR: Record<string, string> = { civ: '#c9a45c', place: '#a9b6c7', monument: '#e0c48a', event: '#c0674a', discovery: '#7fb59a', person: '#efe4cf' };

export function Globe({ points, onPick, height = 440 }: { points: GeoPoint[]; onPick?: (p: GeoPoint) => void; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(440);
  const [rot, setRot] = useState<[number, number]>([-60, -18]);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; r: [number, number] } | null>(null);
  const paused = useRef(false);

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = performance.now();
    const tick = (t: number) => { if (!paused.current && !drag.current) setRot(([l, p]) => [l + (t - last) * 0.006, p]); last = t; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const size = Math.min(w, height);
  const proj = useMemo(() => geoOrthographic().scale(size / 2 - 8).translate([w / 2, height / 2]).rotate(rot).clipAngle(90), [w, height, size, rot]);
  const path = geoPath(proj);
  const centre: [number, number] = [-rot[0], -rot[1]];

  return (
    <div ref={ref} className="relative w-full touch-none select-none" style={{ height }}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, r: rot }; }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setRot([d.r[0] + (e.clientX - d.x) * 0.35, Math.max(-70, Math.min(70, d.r[1] - (e.clientY - d.y) * 0.35))]); }}
      onPointerUp={() => { drag.current = null; }} onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; setHover(null); }}
      role="img" aria-label="Interactive globe of featured civilisations. Drag to rotate.">
      <svg width={w} height={height} className="absolute inset-0">
        <defs>
          <radialGradient id="sea" cx="38%" cy="32%"><stop offset="0%" stopColor="#1f3a5c" /><stop offset="100%" stopColor="#0b1626" /></radialGradient>
          <radialGradient id="glow" cx="50%" cy="50%"><stop offset="85%" stopColor="#c9a45c00" /><stop offset="100%" stopColor="#c9a45c33" /></radialGradient>
        </defs>
        <circle cx={w / 2} cy={height / 2} r={size / 2 - 2} fill="url(#glow)" />
        <path d={path({ type: 'Sphere' }) ?? ''} fill="url(#sea)" stroke="#c9a45c66" strokeWidth={1} />
        <path d={path(GRAT) ?? ''} fill="none" stroke="#c9a45c22" strokeWidth={0.6} />
        <path d={path(LAND) ?? ''} fill="#e3d3b4" fillOpacity={0.88} stroke="#9c6b3c" strokeWidth={0.5} />
        {points.map((p) => {
          if (geoDistance(p.lonlat, centre) > Math.PI / 2 - 0.05) return null;
          const xy = proj(p.lonlat); if (!xy) return null;
          const on = hover === p.id;
          return (
            <g key={p.id} transform={`translate(${xy[0]} ${xy[1]})`} className="cursor-pointer" onPointerDown={(e) => e.stopPropagation()} onClick={() => onPick?.(p)} onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)}>
              <circle r={on ? 11 : 8} fill="#c9a45c" fillOpacity={0.18} />
              <circle r={on ? 5 : 3.6} fill={p.color ?? KIND_COLOR[p.kind]} stroke="#0b1522" strokeWidth={1.2} />
              {(on || points.length < 14) && <text x={8} y={4} fontSize={12} fontFamily="Inter" fontWeight={600} fill="#0b1522" stroke="#efe4cf" strokeWidth={3} paintOrder="stroke">{p.label}</text>}
              <title>{p.label}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface MapRoute { id: string; label: string; points: [number, number][] }

export function AtlasMap({ points, routes = [], selected, onPick, onMapClick, focus, height = 560, guess, answer }: {
  points: GeoPoint[]; routes?: MapRoute[]; selected?: string | null; onPick?: (p: GeoPoint) => void; onMapClick?: (lonlat: [number, number]) => void;
  focus?: [number, number] | null; height?: number; guess?: [number, number] | null; answer?: [number, number] | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(900);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; v: typeof view; moved: boolean } | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => { const k = Math.min(Math.max(v.k * Math.exp(-e.deltaY * 0.0015), 1), 12); return { k, x: mx - ((mx - v.x) / v.k) * k, y: my - ((my - v.y) / v.k) * k }; });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); };
  }, []);

  const proj: GeoProjection = useMemo(() => geoNaturalEarth1().fitExtent([[8, 8], [w - 8, height - 8]], { type: 'Sphere' }), [w, height]);
  const path = geoPath(proj);
  useEffect(() => {
    if (!focus) return;
    const xy = proj(focus); if (!xy) return;
    const k = 4; setView({ k, x: w / 2 - xy[0] * k, y: height / 2 - xy[1] * k });
  }, [focus, proj, w, height]);

  const zoomBy = (f: number) => setView((v) => { const k = Math.min(Math.max(v.k * f, 1), 12); const cx = w / 2, cy = height / 2; return { k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k }; });
  const inv = 1 / view.k;

  return (
    <div ref={ref} className="relative w-full overflow-hidden rounded-xl border border-rule2 bg-[#0d1a2a]" style={{ height }}>
      <svg width={w} height={height} className="absolute inset-0 touch-none select-none" style={{ cursor: drag.current ? 'grabbing' : onMapClick ? 'crosshair' : 'grab' }}
        onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; setView({ ...d.v, x: d.v.x + dx, y: d.v.y + dy }); }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null;
          if (d && !d.moved && onMapClick) {
            const r = (e.currentTarget as Element).getBoundingClientRect();
            const ll = proj.invert?.([(e.clientX - r.left - view.x) / view.k, (e.clientY - r.top - view.y) / view.k]);
            if (ll) onMapClick([ll[0], ll[1]]);
          }
        }}
        role="application" aria-label="Historical atlas map. Drag to pan, scroll to zoom.">
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={path({ type: 'Sphere' }) ?? ''} fill="#10233a" stroke="#c9a45c55" strokeWidth={inv} />
          <path d={path(GRAT) ?? ''} fill="none" stroke="#c9a45c1c" strokeWidth={0.5 * inv} />
          <path d={path(LAND) ?? ''} fill="#e8dbc0" stroke="#9c6b3c" strokeWidth={0.6 * inv} />
          {routes.map((r) => <path key={r.id} d={path({ type: 'LineString', coordinates: r.points }) ?? ''} fill="none" stroke="#9c6b3c" strokeWidth={2 * inv} strokeDasharray={`${6 * inv} ${4 * inv}`}><title>{r.label}</title></path>)}
          {points.map((p) => {
            const xy = proj(p.lonlat); if (!xy) return null;
            const sel = selected === p.id;
            return (
              <g key={p.id} transform={`translate(${xy[0]} ${xy[1]}) scale(${inv})`} className="cursor-pointer" onPointerDown={(e) => e.stopPropagation()} onClick={() => onPick?.(p)}>
                {p.halo && <circle r={p.size ?? 26} fill="#c9a45c" fillOpacity={0.12} stroke="#9c6b3c" strokeOpacity={0.8} strokeDasharray="3 3" />}
                <circle r={sel ? 7 : 4.5} fill={p.color ?? KIND_COLOR[p.kind]} stroke={sel ? '#fff' : '#0b1522'} strokeWidth={sel ? 2 : 1.2} />
                {(view.k > 2.2 || sel || p.kind === 'civ') && <text x={8} y={4} fontSize={11} fontFamily="Inter" fontWeight={p.kind === 'civ' ? 600 : 500} fill="#1b1e23" stroke="#efe4cf" strokeWidth={3} paintOrder="stroke">{p.label}</text>}
                <title>{p.label}</title>
              </g>
            );
          })}
          {guess && (() => { const a = proj(guess); return a ? <circle cx={a[0]} cy={a[1]} r={6 * inv} fill="#c0674a" stroke="#fff" strokeWidth={1.5 * inv} /> : null; })()}
          {answer && (() => { const a = proj(answer), g = guess && proj(guess); return a ? <g>{g && <line x1={g[0]} y1={g[1]} x2={a[0]} y2={a[1]} stroke="#c0674a" strokeDasharray={`${4 * inv} ${3 * inv}`} strokeWidth={1.5 * inv} />}<circle cx={a[0]} cy={a[1]} r={7 * inv} fill="#7fb59a" stroke="#fff" strokeWidth={1.5 * inv} /></g> : null; })()}
        </g>
      </svg>
      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-lg border border-rule2 bg-navy/90">
        <button className="h-9 w-9 text-lg text-parch hover:bg-deep" onClick={() => zoomBy(1.5)} aria-label="Zoom in">+</button>
        <button className="h-9 w-9 border-t border-rule2 text-lg text-parch hover:bg-deep" onClick={() => zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
        <button className="h-9 w-9 border-t border-rule2 text-[11px] text-parch hover:bg-deep" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label="Reset view">Reset</button>
      </div>
      {height >= 300 && <p className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-fog">Modern coastlines: Natural Earth (public domain). No historical borders are drawn.</p>}
    </div>
  );
}

/** Great-circle distance in km. */
export const kmBetween = (a: [number, number], b: [number, number]) => geoDistance(a, b) * 6371;
