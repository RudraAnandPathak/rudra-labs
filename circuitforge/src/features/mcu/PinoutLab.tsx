import { useMemo, useState } from 'react';
import { allDefs, getDef } from '../../registry';
import type { PinDef } from '../../registry/types';
import { cx, inputBase, inputCls, Panel, SimBadge, Tag } from '../../components/ui';
import { useActiveProject, useProjects } from '../../store/projects';
import { buildNetlist } from '../../sim/netlist';
import type { BoardConfig } from '../../types/project';

const FILTERS: { id: string; label: string; test: (p: PinDef) => boolean }[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'pwm', label: 'PWM', test: (p) => p.kind === 'pwm' || !!p.functions?.some((f) => f === 'PWM') },
  { id: 'adc', label: 'Analog in', test: (p) => p.kind === 'analog' || !!p.functions?.some((f) => /ADC/.test(f)) },
  { id: 'i2c', label: 'I²C', test: (p) => !!p.functions?.some((f) => /I2C/.test(f)) },
  { id: 'spi', label: 'SPI', test: (p) => !!p.functions?.some((f) => /SPI/.test(f)) },
  { id: 'uart', label: 'UART', test: (p) => p.kind === 'uart' || !!p.functions?.some((f) => /UART|RX|TX/.test(f)) },
  { id: 'int', label: 'Interrupt', test: (p) => !!p.functions?.some((f) => /^INT/.test(f)) },
  { id: 'dac', label: 'DAC / Touch', test: (p) => !!p.functions?.some((f) => /DAC|Touch/.test(f)) },
  { id: 'caution', label: 'Caveats', test: (p) => !!p.note },
  { id: 'power', label: 'Power', test: (p) => p.kind === 'power' || p.kind === 'ground' },
];
const MODES: BoardConfig['pinModes'][string][] = ['INPUT', 'INPUT_PULLUP', 'OUTPUT', 'ANALOG', 'PWM', 'UNUSED'];

const pinColor = (p: PinDef) => p.kind === 'power' ? 'bg-err/80' : p.kind === 'ground' ? 'bg-mute' : p.kind === 'analog' ? 'bg-ok/80' : p.kind === 'pwm' ? 'bg-blue' : p.kind === 'input' ? 'bg-warn/80' : p.kind === 'nc' ? 'bg-line2' : 'bg-cyan/80';

export function PinoutLab() {
  const boards = allDefs().filter((d) => d.category === 'Development Boards');
  const project = useActiveProject();
  const setPinMode = useProjects((s) => s.setPinMode);
  const primary = project?.board.primaryBoard ? project.circuit.components.find((c) => c.id === project.board.primaryBoard) : undefined;
  const [boardId, setBoardId] = useState(primary?.type ?? 'esp32-devkit');
  const [filter, setFilter] = useState('all');
  const [pinId, setPinId] = useState<string | null>(null);
  const def = getDef(boardId)!;
  const f = FILTERS.find((x) => x.id === filter)!;
  const pin = def.pins.find((p) => p.id === pinId) ?? null;
  const left = def.pins.filter((p) => p.side !== 'right'), right = def.pins.filter((p) => p.side === 'right');
  const sim = def.sim?.kind === 'board' ? def.sim : null;

  const inProject = primary && primary.type === boardId ? primary : undefined;
  const conn = useMemo(() => {
    if (!project || !inProject) return new Map<string, string>();
    const nl = buildNetlist(project.circuit);
    const m = new Map<string, string>();
    def.pins.forEach((p) => { const net = nl.nets[nl.netOf(inProject.id, p.id)]; const o = net?.pins.filter((x) => x.inst.id !== inProject.id) ?? []; if (o.length) m.set(p.id, o.map((x) => `${x.inst.ref}.${x.def.pins.find((q) => q.id === x.pin)?.name}`).join(', ')); });
    return m;
  }, [project, inProject, def]);

  const Row = ({ p, side }: { p: PinDef; side: 'l' | 'r' }) => {
    const on = f.test(p);
    return (
      <button onClick={() => setPinId(p.id)} className={cx('flex h-7 w-full items-center gap-2 rounded px-1.5 text-[12px] transition-opacity', side === 'r' && 'flex-row-reverse text-right', pinId === p.id ? 'bg-cyan/15' : 'hover:bg-raised', !on && 'opacity-25')}>
        <span className={cx('h-3 w-3 shrink-0 rounded-sm', pinColor(p))} />
        <span className="w-[4.5rem] shrink-0 truncate font-mono">{p.name}</span>
        <span className="truncate text-[11px] text-mute">{conn.get(p.id) ? `→ ${conn.get(p.id)}` : p.functions?.slice(0, 2).join(' · ')}</span>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <select className={cx(inputBase, 'h-9 w-auto')} value={boardId} onChange={(e) => { setBoardId(e.target.value); setPinId(null); }} aria-label="Board">
          {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <SimBadge s={def.simSupport} />
        {inProject ? <Tag tone="ok">Primary board of “{project!.name}” ({inProject.ref}) — connections shown</Tag> : project ? <Tag>Not the primary board of the open project</Tag> : null}
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pin capability filter">
        {FILTERS.map((x) => <button key={x.id} onClick={() => setFilter(x.id)} className={cx('h-8 rounded-full border px-3 text-[12px]', filter === x.id ? 'border-cyan/60 bg-cyan/12 text-cyan' : 'border-line2 text-dim hover:text-ink')}>{x.label} <span className="font-mono text-mute">{def.pins.filter(x.test).length}</span></button>)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title={`${def.name} — header pinout`} bodyClass="p-3">
          {def.pinDataNote && <p className="mb-3 text-[12px] text-warn">{def.pinDataNote}</p>}
          <div className="grid grid-cols-[minmax(0,1fr)_110px_minmax(0,1fr)] items-start gap-2 max-md:grid-cols-1">
            <div className="space-y-0.5">{left.map((p) => <Row key={p.id} p={p} side="l" />)}</div>
            <div className="relative mx-auto hidden h-full min-h-[300px] w-[110px] rounded-lg border-2 md:block" style={{ borderColor: '#2a6f8f', background: def.color ?? '#0e1a24' }} aria-hidden>
              <div className="absolute left-1/2 top-3 h-6 w-10 -translate-x-1/2 rounded-sm bg-slate-300/80" />
              <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded bg-black/70" />
              <p className="absolute bottom-3 w-full text-center font-mono text-[10px] text-white/70">{def.id}</p>
            </div>
            <div className="space-y-0.5">{right.map((p) => <Row key={p.id} p={p} side="r" />)}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-3 text-[11px] text-dim">
            {[['bg-cyan/80', 'Digital I/O'], ['bg-blue', 'PWM'], ['bg-ok/80', 'Analog'], ['bg-warn/80', 'Input only'], ['bg-err/80', 'Power'], ['bg-mute', 'Ground']].map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><i className={cx('h-2.5 w-2.5 rounded-sm', c)} />{l}</span>)}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="Electrical constraints">
            <dl className="divide-y divide-line text-[13px]">
              {sim && <><Item k="Logic level" v={`${sim.logicV} V`} /><Item k="5 V tolerant inputs" v={sim.fiveVTolerant ? 'Yes (check per pin)' : 'No — divide or level-shift 5 V signals'} warn={!sim.fiveVTolerant} /><Item k="GPIO current (recommended)" v={`${sim.gpioMaxmA} mA per pin`} /><Item k="GPIO absolute maximum" v={`${sim.gpioAbsMaxmA} mA`} /></>}
              {Object.entries(def.electrical).map(([k, v]) => <Item key={k} k={k} v={v} />)}
            </dl>
            <p className="mt-3 text-[11px] text-mute">Drive motors, relays and long LED strips through a transistor or driver, never directly from a pin.</p>
          </Panel>
          <Panel title={pin ? `Pin ${pin.name}` : 'Pin details'}>
            {!pin ? <p className="text-[13px] text-dim">Select a pin to see its functions, caveats and connections.</p> : (
              <div className="space-y-3 text-[13px]">
                <div className="flex flex-wrap gap-1.5"><Tag tone="cyan">{pin.kind}</Tag>{pin.functions?.map((x) => <Tag key={x}>{x}</Tag>)}</div>
                {pin.note && <p className="rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-warn">{pin.note}</p>}
                <p className="text-dim">Connected to: <span className="text-ink">{conn.get(pin.id) ?? (inProject ? 'nothing' : 'open a project whose primary board is this one')}</span></p>
                {inProject && !['power', 'ground', 'nc'].includes(pin.kind) && (
                  <label className="block"><span className="mb-1 block text-[12px] text-dim">Intended mode (saved to the project's board configuration)</span>
                    <select className={cx(inputCls, 'h-8 text-[13px]')} value={project!.board.pinModes[pin.id] ?? ''} onChange={(e) => setPinMode(pin.id, (e.target.value || null) as never)}>
                      <option value="">Not set</option>{MODES.filter((m) => !(pin.kind === 'input' && (m === 'OUTPUT' || m === 'PWM'))).map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </label>
                )}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

const Item = ({ k, v, warn }: { k: string; v: string; warn?: boolean }) => <div className="flex justify-between gap-4 py-2"><dt className="text-dim">{k}</dt><dd className={cx('text-right', warn && 'text-warn')}>{v}</dd></div>;
