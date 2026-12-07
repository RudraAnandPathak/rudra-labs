import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import type { Project } from '../../types/project';
import { useEditor } from './editorStore';
import { fmt, simulate, type SimMessage, type SimResult } from '../../sim/solver';
import { useProjects } from '../../store/projects';
import { Button, cx, inputCls, Tag, toast } from '../../components/ui';
import { parseSI } from '../../calc/units';
import { timeAgo } from '../projects/ProjectsPage';

const ICON = { error: <XCircle size={14} className="mt-0.5 shrink-0 text-err" />, warning: <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />, info: <Info size={14} className="mt-0.5 shrink-0 text-cyan" /> };
const SERIES = ['#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#a78bfa', '#f87171'];

export function SimPanel({ project, erc }: { project: Project; erc: SimMessage[] }) {
  const { bottomOpen, bottomTab, result, transient, set } = useEditor();
  const msgs = [...erc.map((m) => ({ ...m, src: 'ERC' })), ...(result?.messages ?? []).map((m) => ({ ...m, src: 'DC' })), ...(transient && transient !== result ? transient.messages.filter((m) => m.level !== 'info').map((m) => ({ ...m, src: 'TRAN' })) : [])];
  const errs = msgs.filter((m) => m.level === 'error').length, warns = msgs.filter((m) => m.level === 'warning').length;
  const tabs = [
    { id: 'messages' as const, label: 'Checks', badge: errs ? <Tag tone="err">{errs}</Tag> : warns ? <Tag tone="warn">{warns}</Tag> : null },
    { id: 'results' as const, label: 'Part results' },
    { id: 'nodes' as const, label: 'Node voltages' },
    { id: 'transient' as const, label: 'Transient' },
    { id: 'history' as const, label: 'History' },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line px-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => set({ bottomTab: t.id, bottomOpen: true })} className={cx('flex h-9 items-center gap-1.5 border-b-2 px-3 text-[13px]', bottomTab === t.id && bottomOpen ? 'border-cyan text-ink' : 'border-transparent text-dim hover:text-ink')}>{t.label}{t.badge}</button>
        ))}
        <span className="ml-auto pr-2 text-[12px] text-mute">{result ? (result.ok ? 'Last run: no errors' : 'Last run: errors found') : 'Not simulated yet'}</span>
        <button className="grid h-8 w-8 place-items-center text-dim hover:text-ink" onClick={() => set({ bottomOpen: !bottomOpen })} aria-label={bottomOpen ? 'Collapse panel' : 'Expand panel'}>{bottomOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
      </div>
      {bottomOpen && (
        <div className="min-h-0 flex-1 overflow-auto scroll-thin">
          {bottomTab === 'messages' && (
            msgs.length === 0 ? <p className="flex items-center gap-2 p-3 text-[13px] text-dim"><CheckCircle2 size={15} className="text-ok" />No problems found by the electrical rule check{result ? ' or the last simulation' : ''}.</p> : (
              <ul className="divide-y divide-line">
                {msgs.map((m, i) => (
                  <li key={i} className="flex cursor-default items-start gap-2 px-3 py-2 text-[13px] hover:bg-raised" onClick={() => m.inst && set({ selected: [m.inst], selectedWire: null })}>
                    {ICON[m.level]}<span className="flex-1">{m.text}</span><span className="font-mono text-[10px] text-mute">{m.src}</span>
                  </li>
                ))}
              </ul>
            )
          )}
          {bottomTab === 'results' && <PartsTable result={result} />}
          {bottomTab === 'nodes' && <NodesTable result={result} />}
          {bottomTab === 'transient' && <TransientView project={project} />}
          {bottomTab === 'history' && (
            project.simulations.length === 0 ? <p className="p-3 text-[13px] text-dim">Each simulation run is logged here with its outcome.</p> : (
              <table className="w-full text-[12px]"><tbody>
                {project.simulations.map((s) => <tr key={s.id} className="border-b border-line"><td className="px-3 py-1.5 font-mono uppercase text-cyan">{s.kind}</td><td className="px-2">{s.summary}</td><td className="px-2 text-err">{s.errors || ''}</td><td className="px-2 text-warn">{s.warnings || ''}</td><td className="whitespace-nowrap px-3 text-right text-mute">{timeAgo(s.at)}</td></tr>)}
              </tbody></table>
            )
          )}
        </div>
      )}
    </div>
  );
}

function PartsTable({ result }: { result: SimResult | null }) {
  if (!result) return <p className="p-3 text-[13px] text-dim">Run a DC simulation (or switch on Live) to see voltage, current and power for every simulated part.</p>;
  const rows = Object.values(result.parts).sort((a, b) => a.ref.localeCompare(b.ref, undefined, { numeric: true }));
  return (
    <table className="w-full text-[12px]">
      <thead className="sticky top-0 bg-panel text-left text-mute"><tr><th className="px-3 py-1.5 font-medium">Part</th><th className="px-2 text-right font-medium">Voltage</th><th className="px-2 text-right font-medium">Current</th><th className="px-2 text-right font-medium">Power</th><th className="px-3 font-medium">State</th></tr></thead>
      <tbody className="whitespace-nowrap font-mono">
        {rows.map((r) => <tr key={r.inst} className="border-t border-line hover:bg-raised" onClick={() => useEditor.getState().set({ selected: [r.inst] })}><td className="px-3 py-1 text-cyan">{r.ref}</td><td className="px-2 text-right">{r.v !== undefined ? fmt(r.v, 'V') : ''}</td><td className="px-2 text-right">{r.i !== undefined ? fmt(r.i, 'A') : ''}</td><td className="px-2 text-right">{r.p !== undefined ? fmt(r.p, 'W') : ''}</td><td className="px-3 font-sans text-dim">{r.state ?? ''}{r.pins && Object.keys(r.pins).length ? ` ${Object.entries(r.pins).filter(([k, v]) => k !== 'in' && k !== 'out' && Math.abs(v.i) > 1e-6).map(([k, v]) => `${k}: ${fmt(Math.abs(v.i), 'A')}`).join(' · ')}` : ''}</td></tr>)}
        <tr className="border-t border-line2"><td className="px-3 py-1.5 font-sans text-dim">Total delivered by sources</td><td /><td /><td className="px-2 text-right text-ink">{fmt(result.supplyPowerW, 'W')}</td><td /></tr>
      </tbody>
    </table>
  );
}

function NodesTable({ result }: { result: SimResult | null }) {
  if (!result) return <p className="p-3 text-[13px] text-dim">No results yet.</p>;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-px bg-line p-px">
      {result.netlist.nets.filter((n) => n.pins.length > 1 || result.netV[n.id] !== null).map((n) => (
        <div key={n.id} className="flex items-center justify-between bg-panel px-3 py-1.5 text-[12px]"><span className="truncate font-mono text-dim" title={n.pins.map((p) => `${p.inst.ref}.${p.pin}`).join(', ')}>{n.name}</span><span className="font-mono">{result.netV[n.id] === null ? <span className="text-mute">floating</span> : fmt(result.netV[n.id]!, 'V')}</span></div>
      ))}
    </div>
  );
}

function TransientView({ project }: { project: Project }) {
  const { transient, set } = useEditor();
  const log = useProjects((s) => s.logSimulation);
  const [tStop, setTStop] = useState('5');
  const [dt, setDt] = useState('');
  const [chosen, setChosen] = useState<number[] | null>(null);

  const run = () => {
    const T = parseSI(tStop), D = dt ? parseSI(dt) : T / 500;
    if (!(T > 0) || !(D > 0) || T / D > 20000) return toast('err', 'Stop time must be positive and give at most 20 000 steps.');
    const r = simulate(project.circuit, { mode: 'transient', tStop: T, dt: D });
    set({ transient: r });
    setChosen(null);
    const e = r.messages.filter((m) => m.level === 'error').length, w = r.messages.filter((m) => m.level === 'warning').length;
    log({ kind: 'transient', ok: r.ok, summary: `${fmt(T, 's')} in ${r.trace?.t.length ?? 0} steps`, errors: e, warnings: w });
  };

  const nets = useMemo(() => {
    if (!transient?.trace) return [];
    return transient.netlist.nets.filter((n) => n.id !== transient.groundNet && n.pins.length > 1);
  }, [transient]);
  const active = chosen ?? nets.filter((n) => { const s = transient!.trace!.nets[n.id]; return Math.max(...s) - Math.min(...s) > 1e-3; }).slice(0, 4).map((n) => n.id);

  return (
    <div className="flex h-full flex-col gap-2 p-3 md:flex-row">
      <div className="w-full shrink-0 space-y-2 md:w-56">
        <label className="block text-[12px] text-dim">Stop time (s)<input className={cx(inputCls, 'mt-1 h-8 font-mono text-[13px]')} value={tStop} onChange={(e) => setTStop(e.target.value)} /></label>
        <label className="block text-[12px] text-dim">Time step (blank = auto)<input className={cx(inputCls, 'mt-1 h-8 font-mono text-[13px]')} value={dt} placeholder="auto" onChange={(e) => setDt(e.target.value)} /></label>
        <Button size="sm" variant="primary" onClick={run}>Run transient</Button>
        <p className="text-[11px] text-mute">Backward-Euler; capacitors start discharged. Switch states are held constant during the run.</p>
        {nets.length > 0 && (
          <div className="max-h-32 space-y-0.5 overflow-auto scroll-thin">
            {nets.map((n) => (
              <label key={n.id} className="flex items-center gap-1.5 text-[12px]"><input type="checkbox" checked={active.includes(n.id)} onChange={() => setChosen(active.includes(n.id) ? active.filter((x) => x !== n.id) : [...active, n.id])} /><span className="truncate font-mono">{n.name}</span></label>
            ))}
          </div>
        )}
      </div>
      <div className="relative min-h-[160px] flex-1 rounded-lg border border-line bg-base">
        {transient?.trace ? <Chart t={transient.trace.t} series={active.map((id, i) => ({ name: transient.netlist.nets[id].name, data: transient.trace!.nets[id], color: SERIES[i % SERIES.length] }))} /> : <p className="grid h-full place-items-center text-[13px] text-mute">Run a transient analysis to plot node voltages over time.</p>}
      </div>
    </div>
  );
}

function Chart({ t, series }: { t: number[]; series: { name: string; data: number[]; color: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 180 });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const { w, h } = size, L = 48, R = 12, T = 12, B = 24;
  const all = series.flatMap((s) => s.data);
  let lo = Math.min(0, ...all), hi = Math.max(...all, 0.001);
  if (hi - lo < 1e-6) hi = lo + 1;
  const pad = (hi - lo) * 0.08; lo = lo < 0 ? lo - pad : 0; hi += pad;
  const t1 = t[t.length - 1] || 1;
  const X = (x: number) => L + (x / t1) * (w - L - R), Y = (y: number) => T + (1 - (y - lo) / (hi - lo)) * (h - T - B);
  const step = Math.max(1, Math.floor(t.length / (w - L - R)));
  const yTicks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const xTicks = w > 420 ? Array.from({ length: 6 }, (_, i) => (t1 * i) / 5) : [0, t1];
  return (
    <div ref={ref} className="absolute inset-0" onMouseLeave={() => setHover(null)} onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); const x = ((e.clientX - r.left - L) / (w - L - R)) * t1; setHover(Math.min(Math.max(Math.round((x / t1) * (t.length - 1)), 0), t.length - 1)); }}>
      <svg width={w} height={h} className="block">
        {yTicks.map((y, i) => <g key={i}><line x1={L} x2={w - R} y1={Y(y)} y2={Y(y)} stroke="#1d2631" /><text x={L - 6} y={Y(y) + 3} textAnchor="end" fontSize={10} fill="#66748a" fontFamily="JetBrains Mono">{fmt(y, 'V')}</text></g>)}
        {xTicks.map((x, i) => <text key={i} x={X(x)} y={h - 6} textAnchor="middle" fontSize={10} fill="#66748a" fontFamily="JetBrains Mono">{fmt(x, 's')}</text>)}
        {series.map((s) => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth={1.8} points={s.data.filter((_, i) => i % step === 0 || i === s.data.length - 1).map((v, j, arr) => { const i = j === arr.length - 1 ? s.data.length - 1 : j * step; return `${X(t[i])},${Y(v)}`; }).join(' ')} />)}
        {hover !== null && <line x1={X(t[hover])} x2={X(t[hover])} y1={T} y2={h - B} stroke="#94a3b8" strokeDasharray="3 3" />}
      </svg>
      <div className="pointer-events-none absolute right-3 top-2 space-y-0.5 rounded-md bg-panel/90 px-2 py-1 text-[11px]">
        {hover !== null && <p className="font-mono text-dim">t = {fmt(t[hover], 's')}</p>}
        {series.map((s) => <p key={s.name} className="flex items-center gap-1.5 font-mono"><i className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}{hover !== null && <span className="ml-1">{fmt(s.data[hover], 'V')}</span>}</p>)}
      </div>
    </div>
  );
}
