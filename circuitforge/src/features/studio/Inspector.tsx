import { useState } from 'react';
import { RotateCw, Trash2, Copy, BookOpen, Cpu } from 'lucide-react';
import type { Circuit, ComponentInstance, Project } from '../../types/project';
import { getDef } from '../../registry';
import type { PropSpec } from '../../registry/types';
import { useProjects } from '../../store/projects';
import { useEditor } from './editorStore';
import { Button, cx, inputBase, inputCls, SimBadge, Tag } from '../../components/ui';
import { parseSI, formatSI } from '../../calc/units';
import { fmt } from '../../sim/solver';
import { buildNetlist } from '../../sim/netlist';
import { useUi } from '../../app/ui';
import { go } from '../../app/router';
import { duplicateSelection, deleteSelection, rotateSelection } from './actions';

const WIRE_COLORS = ['#5eead4', '#f87171', '#64748b', '#fbbf24', '#60a5fa', '#34d399', '#c084fc', '#f8fafc'];

function NumInput({ spec, value, onCommit }: { spec: PropSpec; value: number; onCommit: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (Number.isFinite(value) ? formatSI(value, '', 6).trim() : '');
  const commit = () => {
    if (text === null) return;
    const v = parseSI(text);
    if (Number.isFinite(v) && (spec.min === undefined || v >= spec.min) && (spec.max === undefined || v <= spec.max)) onCommit(v);
    setText(null);
  };
  const invalid = text !== null && (!Number.isFinite(parseSI(text)) || (spec.min !== undefined && parseSI(text) < spec.min) || (spec.max !== undefined && parseSI(text) > spec.max));
  return (
    <div className="flex items-center gap-1.5">
      <input className={cx(inputCls, 'h-8 font-mono text-[13px]', invalid && 'border-err')} value={shown} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label={spec.label} aria-invalid={invalid} />
      <span className="w-6 text-[12px] text-mute">{spec.unit}</span>
    </div>
  );
}

export function Inspector({ project }: { project: Project }) {
  const { selected, selectedWire, result, live } = useEditor();
  const { editCircuit, updateMeta } = useProjects();
  const c = project.circuit;

  const patchInst = (id: string, fn: (i: ComponentInstance) => ComponentInstance) => editCircuit((cc) => ({ ...cc, components: cc.components.map((x) => (x.id === id ? fn(x) : x)) }));

  if (selectedWire) {
    const w = c.wires.find((x) => x.id === selectedWire);
    if (!w) return null;
    const name = (r: { inst: string; pin: string }) => { const i = c.components.find((x) => x.id === r.inst); const d = i && getDef(i.type); return `${i?.ref}.${d?.pins.find((p) => p.id === r.pin)?.name ?? r.pin}`; };
    return (
      <div className="space-y-4 p-4">
        <h3 className="font-semibold">Wire</h3>
        <p className="font-mono text-[13px] text-dim">{name(w.from)} → {name(w.to)}</p>
        <div><p className="mb-1.5 text-[12px] text-dim">Colour</p><div className="flex flex-wrap gap-1.5">{WIRE_COLORS.map((col) => <button key={col} aria-label={`Colour ${col}`} onClick={() => editCircuit((cc) => ({ ...cc, wires: cc.wires.map((x) => (x.id === w.id ? { ...x, color: col } : x)) }))} className={cx('h-7 w-7 rounded-md border', w.color === col ? 'border-ink' : 'border-line2')} style={{ background: col }} />)}</div></div>
        <Button variant="danger" size="sm" onClick={() => { editCircuit((cc) => ({ ...cc, wires: cc.wires.filter((x) => x.id !== w.id) })); useEditor.getState().set({ selectedWire: null }); }}><Trash2 size={14} />Delete wire</Button>
      </div>
    );
  }

  if (selected.length > 1) {
    return (
      <div className="space-y-3 p-4">
        <h3 className="font-semibold">{selected.length} parts selected</h3>
        <p className="font-mono text-[12px] text-dim">{c.components.filter((x) => selected.includes(x.id)).map((x) => x.ref).join(', ')}</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" onClick={rotateSelection}><RotateCw size={14} />Rotate</Button><Button size="sm" onClick={duplicateSelection}><Copy size={14} />Duplicate</Button><Button size="sm" variant="danger" onClick={deleteSelection}><Trash2 size={14} />Delete</Button></div>
      </div>
    );
  }

  const inst = c.components.find((x) => x.id === selected[0]);
  if (!inst) return <ProjectInfo project={project} c={c} updateMeta={updateMeta} />;
  const def = getDef(inst.type)!;
  const r = result?.parts[inst.id];
  const nl = buildNetlist(c);

  return (
    <div className="space-y-4 p-4">
      <div>
        <div className="flex items-center gap-2"><input className={cx(inputBase, 'h-8 w-20 shrink-0 font-mono text-[13px]')} value={inst.ref} maxLength={12} onChange={(e) => patchInst(inst.id, (i) => ({ ...i, ref: e.target.value.replace(/\s/g, '') || i.ref }))} aria-label="Reference designator" /><h3 className="truncate font-semibold">{def.name}</h3></div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5"><SimBadge s={def.simSupport} /><Tag>{def.category}</Tag></div>
        {def.simNote && <p className="mt-2 text-[12px] text-dim">{def.simNote}</p>}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" onClick={rotateSelection}><RotateCw size={14} />Rotate</Button>
        <Button size="sm" onClick={duplicateSelection}><Copy size={14} />Duplicate</Button>
        <Button size="sm" variant="ghost" onClick={() => { useUi.getState().set({ libraryFocus: def.id }); go('library'); }}><BookOpen size={14} />Datasheet</Button>
        <Button size="sm" variant="danger" onClick={deleteSelection}><Trash2 size={14} /></Button>
      </div>

      {def.propSpecs.length > 0 && (
        <section className="space-y-2.5">
          <h4 className="text-[12px] font-medium text-mute">Properties</h4>
          {def.propSpecs.map((spec) => (
            <label key={spec.key} className="block">
              <span className="mb-1 block text-[12px] text-dim">{spec.label}</span>
              {spec.type === 'number' && spec.key === 'position' ? (
                <div className="flex items-center gap-2"><input type="range" min={0} max={100} className="flex-1" value={Number(inst.props.position ?? 50)} onChange={(e) => patchInst(inst.id, (i) => ({ ...i, props: { ...i.props, position: Number(e.target.value) } }))} aria-label={spec.label} /><span className="w-10 text-right font-mono text-[12px]">{String(inst.props.position)}%</span></div>
              ) : spec.type === 'number' ? (
                <NumInput key={`${inst.id}:${spec.key}`} spec={spec} value={Number(inst.props[spec.key])} onCommit={(v) => patchInst(inst.id, (i) => ({ ...i, props: { ...i.props, [spec.key]: v } }))} />
              ) : spec.type === 'boolean' ? (
                <button onClick={() => patchInst(inst.id, (i) => ({ ...i, props: { ...i.props, [spec.key]: !i.props[spec.key] } }))} className={cx('h-8 rounded-md border px-3 text-[13px]', inst.props[spec.key] ? 'border-cyan/50 bg-cyan/10 text-cyan' : 'border-line2 text-dim')} aria-pressed={!!inst.props[spec.key]}>{inst.props[spec.key] ? 'On' : 'Off'}</button>
              ) : spec.type === 'select' ? (
                <select className={cx(inputCls, 'h-8 text-[13px]')} value={String(inst.props[spec.key])} onChange={(e) => patchInst(inst.id, (i) => ({ ...i, props: { ...i.props, [spec.key]: e.target.value } }))}>{spec.options?.map((o) => <option key={o}>{o}</option>)}</select>
              ) : null}
            </label>
          ))}
        </section>
      )}

      {r && (live || result) && (
        <section className="rounded-lg border border-line bg-base p-3">
          <h4 className="mb-2 text-[12px] font-medium text-mute">Simulation (DC operating point)</h4>
          <dl className="grid grid-cols-2 gap-y-1 font-mono text-[12px]">
            {r.v !== undefined && <><dt className="text-dim">Voltage</dt><dd className="text-right">{fmt(r.v, 'V')}</dd></>}
            {r.i !== undefined && <><dt className="text-dim">Current</dt><dd className="text-right">{fmt(r.i, 'A')}</dd></>}
            {r.p !== undefined && <><dt className="text-dim">Power</dt><dd className="text-right">{fmt(r.p, 'W')}</dd></>}
            {r.state && <><dt className="text-dim">State</dt><dd className="text-right">{r.state}</dd></>}
          </dl>
        </section>
      )}

      {def.sim?.kind === 'board' && <GpioTable inst={inst} onSet={(pin, mode) => patchInst(inst.id, (i) => ({ ...i, props: { ...i.props, [`gpio:${pin}`]: mode } }))} pinResults={r?.pins} />}

      <section>
        <h4 className="mb-1.5 text-[12px] font-medium text-mute">Pins & connections</h4>
        <ul className="max-h-64 space-y-0.5 overflow-auto pr-1 scroll-thin">
          {def.pins.map((p) => {
            const net = nl.nets[nl.netOf(inst.id, p.id)];
            const others = net?.pins.filter((x) => !(x.inst.id === inst.id && x.pin === p.id) && c.wires.length).filter((x) => x.inst.id !== inst.id || net.pins.length > 1) ?? [];
            const wired = c.wires.some((w) => (w.from.inst === inst.id && w.from.pin === p.id) || (w.to.inst === inst.id && w.to.pin === p.id));
            return (
              <li key={p.id} className="flex items-start justify-between gap-2 rounded px-1.5 py-1 text-[12px] hover:bg-raised" title={p.note}>
                <span className={cx('font-mono', p.kind === 'power' ? 'text-err' : p.kind === 'ground' ? 'text-dim' : 'text-ink')}>{p.name}</span>
                <span className="truncate text-right text-mute">{wired ? others.filter((x) => x.inst.id !== inst.id).slice(0, 3).map((x) => `${x.inst.ref}.${x.def.pins.find((q) => q.id === x.pin)?.name}`).join(', ') || 'wired' : '—'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function GpioTable({ inst, onSet, pinResults }: { inst: ComponentInstance; onSet: (pin: string, mode: string) => void; pinResults?: Record<string, { v: number; i: number }> }) {
  const def = getDef(inst.type)!;
  const gpios = def.pins.filter((p) => ['digital', 'pwm', 'analog'].includes(p.kind));
  const [show, setShow] = useState(false);
  const active = gpios.filter((p) => inst.props[`gpio:${p.id}`] === 'HIGH' || inst.props[`gpio:${p.id}`] === 'LOW');
  return (
    <section className="rounded-lg border border-line bg-base p-3">
      <div className="mb-2 flex items-center justify-between"><h4 className="flex items-center gap-1.5 text-[12px] font-medium text-mute"><Cpu size={13} />GPIO output states</h4><button className="text-[12px] text-cyan" onClick={() => setShow(!show)}>{show ? 'Hide pins' : `Edit (${active.length} driven)`}</button></div>
      <p className="text-[11px] text-mute">Until the Phase 3 firmware emulator, set pin levels here to simulate what your code would drive.</p>
      {show && (
        <ul className="mt-2 max-h-56 space-y-1 overflow-auto scroll-thin">
          {gpios.map((p) => {
            const mode = String(inst.props[`gpio:${p.id}`] ?? 'INPUT');
            const pr = pinResults?.[p.id];
            return (
              <li key={p.id} className="flex items-center gap-2 text-[12px]">
                <span className="w-16 font-mono">{p.name}</span>
                <select className={cx(inputCls, 'h-7 flex-1 text-[12px]')} value={mode} onChange={(e) => onSet(p.id, e.target.value)} disabled={p.kind === 'input'} title={p.kind === 'input' ? 'Input-only pin' : undefined}>
                  <option value="INPUT">Input (Hi-Z)</option><option value="HIGH">Output HIGH</option><option value="LOW">Output LOW</option>
                </select>
                <span className="w-16 text-right font-mono text-mute">{pr ? fmt(Math.abs(pr.i), 'A') : ''}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ProjectInfo({ project, c, updateMeta }: { project: Project; c: Circuit; updateMeta: (id: string, p: Partial<Project>) => void }) {
  const board = project.board.primaryBoard ? c.components.find((x) => x.id === project.board.primaryBoard) : undefined;
  const counts = { full: 0, partial: 0, visual: 0 };
  c.components.forEach((x) => { const d = getDef(x.type); if (d) counts[d.simSupport]++; });
  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-[12px] text-mute">Project</p>
        <input className={cx(inputCls, 'mt-1 font-semibold')} value={project.name} maxLength={120} onChange={(e) => updateMeta(project.id, { name: e.target.value })} aria-label="Project name" />
        <textarea className={cx(inputCls, 'mt-2 h-20 py-2 text-[13px]')} placeholder="What is this project for?" value={project.description} maxLength={4000} onChange={(e) => updateMeta(project.id, { description: e.target.value })} aria-label="Project description" />
      </div>
      <dl className="grid grid-cols-2 gap-y-1.5 text-[13px]">
        <dt className="text-dim">Parts</dt><dd className="text-right font-mono">{c.components.length}</dd>
        <dt className="text-dim">Wires</dt><dd className="text-right font-mono">{c.wires.length}</dd>
        <dt className="text-dim">Primary board</dt><dd className="truncate text-right">{board ? `${board.ref} · ${getDef(board.type)?.name}` : '—'}</dd>
        <dt className="text-dim">Simulation coverage</dt><dd className="text-right font-mono text-[12px]">{counts.full} full · {counts.partial} partial · {counts.visual} visual</dd>
      </dl>
      <p className="rounded-lg border border-line bg-base p-3 text-[12px] text-dim">Select a part to edit its properties. Shift-click or drag a box to select several. Drag from pin to pin to wire. Press <kbd className="font-mono text-ink">?</kbd> for all shortcuts.</p>
    </div>
  );
}
