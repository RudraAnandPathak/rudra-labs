import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Circuit, PinRef } from '../../types/project';
import { getDef } from '../../registry';
import { bodySize, instBounds, pinWorld, routeWire, snap, type Pt } from '../../lib/geometry';
import { useProjects } from '../../store/projects';
import { useEditor } from './editorStore';
import { SymbolBody } from './Symbols';
import { uid } from '../../lib/id';
import { fmt } from '../../sim/solver';
import { toast } from '../../components/ui';
import type { SimMessage } from '../../sim/solver';

export const viewport = { w: 800, h: 600 };

type Drag =
  | { kind: 'move'; start: Pt; orig: Map<string, Pt>; moved: boolean; inst: string }
  | { kind: 'pan'; startClient: Pt; origPan: Pt }
  | { kind: 'marquee'; start: Pt; cur: Pt; additive: boolean }
  | { kind: 'wire'; cur: Pt }
  | null;

const voltColor = (v: number | null | undefined) => {
  if (v === null || v === undefined) return '#475569';
  const t = Math.min(Math.abs(v) / 5, 1);
  return v < 0 ? `hsl(270 70% ${45 + t * 20}%)` : `hsl(${200 - t * 200} 85% ${50 + t * 8}%)`;
};

export function fitToContent(c: Circuit) {
  if (!c.components.length) return useEditor.getState().set({ zoom: 1, pan: { x: 40, y: 40 } });
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const i of c.components) { const d = getDef(i.type); if (!d) continue; const b = instBounds(i, d); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  const pad = 60;
  const zoom = Math.min(Math.max(Math.min(viewport.w / (x1 - x0 + pad * 2), viewport.h / (y1 - y0 + pad * 2)), 0.25), 1.6);
  useEditor.getState().set({ zoom, pan: { x: (viewport.w - (x1 - x0) * zoom) / 2 - x0 * zoom, y: (viewport.h - (y1 - y0) * zoom) / 2 - y0 * zoom } });
}

export function Canvas({ circuit, messages }: { circuit: Circuit; messages: SimMessage[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>(null);
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [spaceDown, setSpaceDown] = useState(false);
  const ed = useEditor();
  const { editCircuit, beginGesture, endGesture, addComponent } = useProjects();
  const { zoom, pan, view, selected, selectedWire, wireStart, live, result } = ed;

  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const ro = new ResizeObserver(() => { viewport.w = el.clientWidth; viewport.h = el.clientHeight; });
    ro.observe(el);
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) { setSpaceDown(true); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') setSpaceDown(false); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  // Wheel zoom around the cursor (non-passive so the page does not scroll).
  useEffect(() => {
    const svg = svgRef.current; if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const { zoom: z, pan: p, set } = useEditor.getState();
      const nz = Math.min(Math.max(z * Math.exp(-e.deltaY * 0.0015), 0.2), 4);
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      set({ zoom: nz, pan: { x: mx - ((mx - p.x) / z) * nz, y: my - ((my - p.y) / z) * nz } });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const toWorld = useCallback((clientX: number, clientY: number): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    const { zoom: z, pan: p } = useEditor.getState();
    return { x: (clientX - r.left - p.x) / z, y: (clientY - r.top - p.y) / z };
  }, []);

  const parts = useMemo(() => circuit.components.map((inst) => ({ inst, def: getDef(inst.type)! })).filter((p) => p.def), [circuit.components]);
  const connected = useMemo(() => { const s = new Set<string>(); circuit.wires.forEach((w) => { s.add(`${w.from.inst}:${w.from.pin}`); s.add(`${w.to.inst}:${w.to.pin}`); }); return s; }, [circuit.wires]);
  const flagged = useMemo(() => { const m = new Map<string, 'error' | 'warning'>(); messages.forEach((x) => { if (x.inst && x.level !== 'info' && m.get(x.inst) !== 'error') m.set(x.inst, x.level as 'error' | 'warning'); }); return m; }, [messages]);

  const pinAt = (w: Pt): PinRef | null => {
    const r = 9 / Math.max(zoom, 0.5);
    let best: PinRef | null = null, bd = r * r;
    for (const { inst, def } of parts) {
      const b = instBounds(inst, def);
      if (w.x < b.x - r || w.x > b.x + b.w + r || w.y < b.y - r || w.y > b.y + b.h + r) continue;
      for (const p of def.pins) { const q = pinWorld(inst, def, p.id); const d = (q.x - w.x) ** 2 + (q.y - w.y) ** 2; if (d < bd) { bd = d; best = { inst: inst.id, pin: p.id }; } }
    }
    return best;
  };

  const addWire = (a: PinRef, b: PinRef) => {
    if (a.inst === b.inst && a.pin === b.pin) return;
    const dup = circuit.wires.some((w) => (w.from.inst === a.inst && w.from.pin === a.pin && w.to.inst === b.inst && w.to.pin === b.pin) || (w.to.inst === a.inst && w.to.pin === a.pin && w.from.inst === b.inst && w.from.pin === b.pin));
    if (dup) return toast('info', 'Those pins are already connected.');
    editCircuit((c) => ({ ...c, wires: [...c.wires, { id: uid(), from: a, to: b }] }));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const w = toWorld(e.clientX, e.clientY);
    const set = ed.set;
    if (e.button === 1 || ed.tool === 'pan' || spaceDown) {
      drag.current = { kind: 'pan', startClient: { x: e.clientX, y: e.clientY }, origPan: pan };
      svgRef.current!.setPointerCapture(e.pointerId); return;
    }
    const pin = pinAt(w);
    if (pin) {
      if (wireStart) { addWire(wireStart, pin); set({ wireStart: null }); drag.current = null; return; }
      set({ wireStart: pin, selectedWire: null });
      drag.current = { kind: 'wire', cur: w };
      svgRef.current!.setPointerCapture(e.pointerId); return;
    }
    if (wireStart) { set({ wireStart: null }); }
    const target = e.target as Element;
    const instEl = target.closest('[data-inst]');
    const wireEl = target.closest('[data-wire]');
    if (instEl) {
      const id = instEl.getAttribute('data-inst')!;
      let sel = selected;
      if (e.shiftKey) sel = selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
      else if (!selected.includes(id)) sel = [id];
      set({ selected: sel, selectedWire: null });
      const orig = new Map<string, Pt>();
      circuit.components.forEach((c) => { if (sel.includes(c.id)) orig.set(c.id, { x: c.x, y: c.y }); });
      drag.current = { kind: 'move', start: w, orig, moved: false, inst: id };
      beginGesture();
      svgRef.current!.setPointerCapture(e.pointerId); return;
    }
    if (wireEl) { set({ selectedWire: wireEl.getAttribute('data-wire'), selected: [] }); return; }
    drag.current = { kind: 'marquee', start: w, cur: w, additive: e.shiftKey };
    svgRef.current!.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) { if (wireStart) { drag.current = { kind: 'wire', cur: toWorld(e.clientX, e.clientY) }; rerender(); } return; }
    if (d.kind === 'pan') { ed.set({ pan: { x: d.origPan.x + e.clientX - d.startClient.x, y: d.origPan.y + e.clientY - d.startClient.y } }); return; }
    const w = toWorld(e.clientX, e.clientY);
    if (d.kind === 'move') {
      const dx = snap(w.x - d.start.x), dy = snap(w.y - d.start.y);
      if (!d.moved && Math.abs(w.x - d.start.x) < 3 && Math.abs(w.y - d.start.y) < 3) return;
      d.moved = true;
      editCircuit((c) => ({ ...c, components: c.components.map((x) => (d.orig.has(x.id) ? { ...x, x: d.orig.get(x.id)!.x + dx, y: d.orig.get(x.id)!.y + dy } : x)) }), false);
    } else if (d.kind === 'marquee' || d.kind === 'wire') { d.cur = w; rerender(); }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null;
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    if (!d) return;
    const w = toWorld(e.clientX, e.clientY);
    if (d.kind === 'move') {
      endGesture();
      if (!d.moved && live) {
        const inst = circuit.components.find((c) => c.id === d.inst);
        const def = inst && getDef(inst.type);
        if (inst && def?.sim?.kind === 'switch') editCircuit((c) => ({ ...c, components: c.components.map((x) => (x.id === inst.id ? { ...x, props: { ...x.props, closed: !x.props.closed } } : x)) }));
        if (inst && def?.sim?.kind === 'logic-input') editCircuit((c) => ({ ...c, components: c.components.map((x) => (x.id === inst.id ? { ...x, props: { ...x.props, high: !x.props.high } } : x)) }));
      }
    } else if (d.kind === 'wire') {
      const pin = pinAt(w);
      if (pin && wireStart && !(pin.inst === wireStart.inst && pin.pin === wireStart.pin)) { addWire(wireStart, pin); ed.set({ wireStart: null }); }
      // released on the start pin: stay in click-to-connect mode
    } else if (d.kind === 'marquee') {
      const x0 = Math.min(d.start.x, w.x), x1 = Math.max(d.start.x, w.x), y0 = Math.min(d.start.y, w.y), y1 = Math.max(d.start.y, w.y);
      if (x1 - x0 < 3 && y1 - y0 < 3) { if (!d.additive) ed.set({ selected: [], selectedWire: null }); }
      else {
        const hits = parts.filter(({ inst, def }) => { const b = instBounds(inst, def); return b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0; }).map((p) => p.inst.id);
        ed.set({ selected: d.additive ? [...new Set([...selected, ...hits])] : hits, selectedWire: null });
      }
    }
    rerender();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/x-cf-part');
    if (!type) return;
    const def = getDef(type); if (!def) return;
    const w = toWorld(e.clientX, e.clientY), s = bodySize(def);
    const inst = addComponent(type, snap(w.x - s.w / 2), snap(w.y - s.h / 2));
    if (inst) ed.set({ selected: [inst.id], selectedWire: null });
  };

  const netV = (inst: string, pin: string) => (result ? result.netV[result.netlist.netOf(inst, pin)] : undefined);
  const bg = view === 'pcb' ? '#0c2e20' : view === 'breadboard' ? '#0e131a' : '#0b0f14';
  const gridColor = view === 'pcb' ? '#1a4a33' : '#18212c';
  const d = drag.current;
  const cursor = d?.kind === 'pan' ? 'grabbing' : ed.tool === 'pan' || spaceDown ? 'grab' : wireStart ? 'crosshair' : 'default';

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden" style={{ background: bg }} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <svg ref={svgRef} className="absolute inset-0 h-full w-full touch-none select-none" style={{ cursor }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onContextMenu={(e) => e.preventDefault()} role="application" aria-label="Circuit canvas">
        <defs>
          <pattern id="g-minor" width={10 * zoom} height={10 * zoom} patternUnits="userSpaceOnUse" x={pan.x} y={pan.y}>
            {view === 'breadboard' ? <circle cx={1} cy={1} r={Math.max(0.8, zoom)} fill="#223040" /> : <path d={`M ${10 * zoom} 0 L 0 0 0 ${10 * zoom}`} fill="none" stroke={gridColor} strokeWidth={0.5} opacity={zoom > 0.6 ? 0.6 : 0} />}
          </pattern>
          <pattern id="g-major" width={50 * zoom} height={50 * zoom} patternUnits="userSpaceOnUse" x={pan.x} y={pan.y}>
            <rect width={50 * zoom} height={50 * zoom} fill="url(#g-minor)" />
            {view !== 'breadboard' && <path d={`M ${50 * zoom} 0 L 0 0 0 ${50 * zoom}`} fill="none" stroke={gridColor} strokeWidth={1} />}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#g-major)" />
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          {/* wires */}
          {circuit.wires.map((wire) => {
            const a = circuit.components.find((c) => c.id === wire.from.inst), b = circuit.components.find((c) => c.id === wire.to.inst);
            const da = a && getDef(a.type), db = b && getDef(b.type);
            if (!a || !b || !da || !db) return null;
            const pts = routeWire(pinWorld(a, da, wire.from.pin), pinWorld(b, db, wire.to.pin));
            const v = live && result ? netV(wire.from.inst, wire.from.pin) : undefined;
            const color = view === 'pcb' ? '#d08a2c' : live && result ? voltColor(v) : wire.color ?? '#5eead4';
            const sel = selectedWire === wire.id;
            const p = pts.map((q) => `${q.x},${q.y}`).join(' ');
            return (
              <g key={wire.id} data-wire={wire.id}>
                <polyline points={p} fill="none" stroke="transparent" strokeWidth={12} />
                {sel && <polyline points={p} fill="none" stroke="#22d3ee" strokeWidth={view === 'pcb' ? 9 : 7} opacity={0.35} strokeLinejoin="round" />}
                <polyline points={p} fill="none" stroke={color} strokeWidth={view === 'pcb' ? 5 : view === 'breadboard' ? 3.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
                {live && result && v !== null && v !== undefined && Math.abs(v) > 0.05 && view !== 'pcb' && <polyline points={p} fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.2} className="wire-live" />}
                <title>{live && result ? (v === null || v === undefined ? 'Floating net' : `Net voltage ${fmt(v, 'V')}`) : 'Wire — click to select'}</title>
              </g>
            );
          })}

          {/* components */}
          {parts.map(({ inst, def }) => {
            const s = bodySize(def), b = instBounds(inst, def);
            const r = result?.parts[inst.id];
            const isSel = selected.includes(inst.id);
            const flag = flagged.get(inst.id);
            const meter = result?.meters.find((m) => m.inst === inst.id);
            return (
              <g key={inst.id}>
                <g data-inst={inst.id} transform={`translate(${inst.x} ${inst.y}) rotate(${inst.rotation} ${s.w / 2} ${s.h / 2})`} style={{ cursor: live && (def.sim?.kind === 'switch' || def.sim?.kind === 'logic-input') ? 'pointer' : 'move' }}>
                  <rect x={0} y={0} width={s.w} height={s.h} fill="transparent" />
                  <SymbolBody def={def} inst={inst} view={view} brightness={live ? r?.brightness : 0} state={live ? r?.state : undefined} />
                </g>
                {isSel && <rect x={b.x - 5} y={b.y - 5} width={b.w + 10} height={b.h + 10} rx={6} fill="none" stroke="#22d3ee" strokeDasharray="5 4" pointerEvents="none" />}
                {flag && <rect x={b.x - 3} y={b.y - 3} width={b.w + 6} height={b.h + 6} rx={6} fill="none" stroke={flag === 'error' ? '#f87171' : '#fbbf24'} strokeWidth={1.5} opacity={0.9} pointerEvents="none" />}
                <text x={b.x} y={b.y - 8} fontSize={11} fontFamily="JetBrains Mono" fill={view === 'pcb' ? '#e2e8f0' : '#22d3ee'} pointerEvents="none">{inst.ref}{def.symbol !== 'box' && def.propSpecs[0] && def.propSpecs[0].type === 'number' && view !== 'pcb' ? <tspan fill="#94a3b8"> {fmt(Number(inst.props[def.propSpecs[0].key]), def.propSpecs[0].unit ?? '')}</tspan> : null}</text>
                {live && meter && <text x={b.x + b.w / 2} y={b.y + b.h + 16} textAnchor="middle" fontSize={13} fontWeight={600} fontFamily="JetBrains Mono" fill="#22d3ee" pointerEvents="none">{Number.isNaN(meter.value) ? '— floating' : fmt(meter.value, meter.kind)}</text>}
                {live && !meter && r?.i !== undefined && def.symbol !== 'box' && def.sim?.kind !== 'board' && Math.abs(r.i) > 1e-7 && <text x={b.x + b.w / 2} y={b.y + b.h + 14} textAnchor="middle" fontSize={10} fontFamily="JetBrains Mono" fill="#94a3b8" pointerEvents="none">{fmt(Math.abs(r.i), 'A')}</text>}
              </g>
            );
          })}

          {/* pins */}
          {parts.map(({ inst, def }) => def.pins.map((p) => {
            const q = pinWorld(inst, def, p.id);
            const isConn = connected.has(`${inst.id}:${p.id}`);
            const isStart = wireStart?.inst === inst.id && wireStart.pin === p.id;
            const v = live ? netV(inst.id, p.id) : undefined;
            return (
              <g key={`${inst.id}:${p.id}`}>
                {view === 'pcb'
                  ? <rect x={q.x - 4} y={q.y - 4} width={8} height={8} rx={p === def.pins[0] ? 0 : 4} fill="#d4a24c" stroke="#7a5a20" strokeWidth={0.8} />
                  : <circle cx={q.x} cy={q.y} r={isStart ? 5 : 3.2} fill={isStart ? '#22d3ee' : isConn ? '#5eead4' : '#0b0f14'} stroke={p.kind === 'power' ? '#f87171' : p.kind === 'ground' ? '#94a3b8' : '#5eead4'} strokeWidth={1.3} className="hover:fill-cyan" />}
                <title>{`${inst.ref}.${p.name} — ${p.kind}${p.functions?.length ? ` (${p.functions.join(', ')})` : ''}${p.note ? `\n${p.note}` : ''}${v !== undefined ? `\n${v === null ? 'floating' : fmt(v, 'V')}` : ''}`}</title>
              </g>
            );
          }))}

          {/* rubber band */}
          {wireStart && d?.kind === 'wire' && (() => {
            const inst = circuit.components.find((c) => c.id === wireStart.inst); const def = inst && getDef(inst.type);
            if (!inst || !def) return null;
            const a = pinWorld(inst, def, wireStart.pin);
            return <polyline points={routeWire(a, { x: snap(d.cur.x), y: snap(d.cur.y) }).map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke="#22d3ee" strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" />;
          })()}
          {d?.kind === 'marquee' && <rect x={Math.min(d.start.x, d.cur.x)} y={Math.min(d.start.y, d.cur.y)} width={Math.abs(d.cur.x - d.start.x)} height={Math.abs(d.cur.y - d.start.y)} fill="#22d3ee14" stroke="#22d3ee" strokeDasharray="4 3" pointerEvents="none" />}
        </g>
      </svg>

      {circuit.components.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="max-w-sm rounded-xl border border-dashed border-line2 bg-panel/80 p-6 text-center">
            <p className="font-semibold">Empty canvas</p>
            <p className="mt-1 text-[13px] text-dim">Drag parts in from the left, or click one to drop it in the centre. Drag from a pin to another pin to wire them.</p>
          </div>
        </div>
      )}
      {wireStart && <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-cyan/40 bg-panel px-3 py-1 text-[12px] text-cyan">Click a pin to connect · Esc to cancel</div>}
      <div className="pointer-events-none absolute bottom-2 right-3 font-mono text-[11px] text-mute">{Math.round(zoom * 100)}%</div>
    </div>
  );
}
