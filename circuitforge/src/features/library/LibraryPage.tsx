import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Search, ExternalLink, Plus, Box } from 'lucide-react';
import { CATEGORY_ORDER, getDef, searchDefs, allDefs } from '../../registry';
import { Button, cx, inputCls, SimBadge, Tag, toast } from '../../components/ui';
import { useUi } from '../../app/ui';
import { useActiveProject, useProjects } from '../../store/projects';
import { go } from '../../app/router';
import { viewport } from '../studio/Canvas';
import { bodySize, freeSpot, instBounds } from '../../lib/geometry';
import { useEditor } from '../studio/editorStore';

const Viewer = lazy(() => import('../../three/ComponentViewer'));

export default function LibraryPage() {
  const focus = useUi((s) => s.libraryFocus);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [sim, setSim] = useState('all');
  const [sel, setSel] = useState<string>(focus ?? 'esp32-devkit');
  const project = useActiveProject();
  const addComponent = useProjects((s) => s.addComponent);
  useEffect(() => { if (focus) { setSel(focus); useUi.getState().set({ libraryFocus: null }); } }, [focus]);

  const list = useMemo(() => searchDefs(q, cat, sim).sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name)), [q, cat, sim]);
  const def = getDef(sel);
  const total = allDefs().length;

  const addToProject = () => {
    if (!def) return;
    if (!project) return toast('info', 'Open or create a project first.');
    const { zoom, pan } = useEditor.getState(); const s = bodySize(def);
    const taken = project.circuit.components.flatMap((c) => { const d = getDef(c.type); return d ? [instBounds(c, d)] : []; });
    const at = freeSpot((viewport.w / 2 - pan.x) / zoom - s.w / 2, (viewport.h / 2 - pan.y) / zoom - s.h / 2, s, taken);
    const inst = addComponent(def.id, at.x, at.y);
    if (inst) { useEditor.getState().set({ selected: [inst.id] }); toast('ok', `Added ${inst.ref} to “${project.name}”`); go('studio'); }
  };

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <section className="flex min-h-0 flex-col border-line lg:w-[440px] lg:border-r">
        <div className="space-y-2 border-b border-line p-4">
          <div className="relative"><Search size={15} className="absolute left-2.5 top-2.5 text-mute" /><input className={cx(inputCls, 'pl-8')} placeholder={`Search ${total} components, e.g. "i2c", "esp32", "gas"`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search components" /></div>
          <div className="flex gap-2">
            <select className={cx(inputCls, 'h-8 text-[13px]')} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option>All</option>{CATEGORY_ORDER.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={cx(inputCls, 'h-8 text-[13px]')} value={sim} onChange={(e) => setSim(e.target.value)} aria-label="Simulation support"><option value="all">Any simulation</option><option value="full">Fully simulated</option><option value="partial">Partially simulated</option><option value="visual">Visual only</option></select>
          </div>
          <p className="text-[12px] text-mute">{list.length} of {total} shown</p>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto scroll-thin" style={{ maxHeight: 'calc(100vh - 3.5rem - 150px)' }}>
          {list.length === 0 && <li className="p-6 text-center text-[13px] text-dim">No components match these filters.</li>}
          {list.map((d) => (
            <li key={d.id}>
              <button onClick={() => setSel(d.id)} className={cx('flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left', sel === d.id ? 'bg-cyan/10' : 'hover:bg-raised')}>
                <div className="min-w-0 flex-1"><p className={cx('truncate text-[13px] font-medium', sel === d.id && 'text-cyan')}>{d.name}</p><p className="truncate text-[12px] text-mute">{d.category} · {d.pins.length} pins</p></div>
                <SimBadge s={d.simSupport} short />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {def ? (
        <section className="min-w-0 flex-1 overflow-y-auto scroll-thin">
          <div className="border-b border-line">
            <Suspense fallback={<div className="grid h-[320px] place-items-center text-[13px] text-mute">Loading 3D model…</div>}><Viewer key={def.id} def={def} props={def.defaults} height={320} /></Suspense>
          </div>
          <div className="mx-auto max-w-[920px] space-y-6 p-6">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[26px] font-bold leading-tight">{def.name}</h2>
                <div className="mt-2 flex flex-wrap gap-1.5"><Tag tone="cyan">{def.category}</Tag><SimBadge s={def.simSupport} />{def.operatingV && <Tag>{def.operatingV[0]}–{def.operatingV[1]} V</Tag>}</div>
              </div>
              <Button variant="primary" onClick={addToProject}><Plus size={15} />Add to project</Button>
            </div>
            <p className="max-w-[70ch] text-[15px] text-dim">{def.description}</p>
            {def.simNote && <p className="rounded-lg border border-line bg-panel px-3 py-2 text-[13px] text-dim"><span className="font-medium text-ink">Simulation: </span>{def.simNote}</p>}
            {def.model3d === 'none' && <p className="flex items-center gap-1.5 text-[12px] text-mute"><Box size={13} />Schematic-only element — the 3D view shows a placeholder.</p>}

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-[13px] font-semibold">Electrical properties</h3>
                {Object.keys(def.electrical).length ? <dl className="divide-y divide-line rounded-lg border border-line">{Object.entries(def.electrical).map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2 text-[13px]"><dt className="text-dim">{k.replace(/_/g, ' ')}</dt><dd className="text-right">{v}</dd></div>)}</dl> : <p className="text-[13px] text-mute">Values are set per instance in Properties.</p>}
              </div>
              <div className="space-y-4">
                <div><h3 className="mb-2 text-[13px] font-semibold">Compatibility</h3>{def.compatibility.length ? <ul className="list-disc space-y-1 pl-5 text-[13px] text-dim">{def.compatibility.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="text-[13px] text-mute">No specific notes.</p>}</div>
                <div>
                  <h3 className="mb-2 text-[13px] font-semibold">Datasheet</h3>
                  {def.datasheetQuery ? <a className="inline-flex items-center gap-1.5 text-[13px] text-cyan hover:underline" href={`https://duckduckgo.com/?q=${encodeURIComponent(def.datasheetQuery)}`} target="_blank" rel="noreferrer">Search for the “{def.datasheetQuery}” <ExternalLink size={13} /></a> : <p className="text-[13px] text-mute">Generic part — refer to your supplier's datasheet.</p>}
                  <p className="mt-1 text-[11px] text-mute">CircuitForge links to a search rather than guessing a vendor URL. Always confirm ratings in the manufacturer's datasheet.</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-[13px] font-semibold">Pin configuration ({def.pins.length})</h3>
              {def.pinDataNote && <p className="mb-2 text-[12px] text-warn">{def.pinDataNote}</p>}
              {def.pins.length ? (
                <div className="overflow-x-auto rounded-lg border border-line">
                  <table className="w-full text-[13px]">
                    <thead className="bg-panel text-left text-[12px] text-mute"><tr><th className="px-3 py-2 font-medium">Pin</th><th className="px-3 font-medium">Type</th><th className="px-3 font-medium">Functions</th><th className="px-3 font-medium">Notes</th></tr></thead>
                    <tbody>{def.pins.map((p) => <tr key={p.id} className="border-t border-line"><td className="px-3 py-1.5 font-mono">{p.name}</td><td className="px-3"><span className={cx('text-[12px]', p.kind === 'power' ? 'text-err' : p.kind === 'ground' ? 'text-dim' : 'text-cyan')}>{p.kind}</span></td><td className="px-3 text-[12px] text-dim">{p.functions?.join(', ')}</td><td className="px-3 text-[12px] text-warn">{p.note}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="text-[13px] text-mute">This item has no electrical pins.</p>}
            </div>
            <p className="text-[12px] text-mute">Registry id <span className="font-mono">{def.id}</span> · tags: {def.tags.join(', ') || '—'}</p>
          </div>
        </section>
      ) : <section className="grid flex-1 place-items-center text-dim">Select a component.</section>}
    </div>
  );
}
