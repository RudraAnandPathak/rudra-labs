import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { CATEGORY_ORDER, getDef, searchDefs } from '../../registry';
import { bodySize, freeSpot, instBounds } from '../../lib/geometry';
import { useProjects } from '../../store/projects';
import { useEditor } from './editorStore';
import { viewport } from './Canvas';
import { cx, inputCls } from '../../components/ui';

const dot = { full: 'bg-ok', partial: 'bg-warn', visual: 'bg-mute' };

export function Palette() {
  const [q, setQ] = useState('');
  const [openCats, setOpen] = useState<Record<string, boolean>>({ 'Sources & Instruments': true, 'Basic Electronics': true });
  const addComponent = useProjects((s) => s.addComponent);
  const recent = useProjects((s) => s.recentComponents);
  const results = useMemo(() => searchDefs(q), [q]);

  const add = (type: string) => {
    const { zoom, pan, set } = useEditor.getState();
    const def = getDef(type);
    if (!def) return;
    const s = bodySize(def);
    const st = useProjects.getState();
    const comps = st.activeId ? st.projects[st.activeId].circuit.components : [];
    const taken = comps.flatMap((c) => { const d = getDef(c.type); return d ? [instBounds(c, d)] : []; });
    const at = freeSpot((viewport.w / 2 - pan.x) / zoom - s.w / 2, (viewport.h / 2 - pan.y) / zoom - s.h / 2, s, taken);
    const inst = addComponent(type, at.x, at.y);
    if (inst) set({ selected: [inst.id], selectedWire: null });
  };

  const Item = ({ id, name, sim }: { id: string; name: string; sim: 'full' | 'partial' | 'visual' }) => (
    <button draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-cf-part', id); e.dataTransfer.effectAllowed = 'copy'; }} onClick={() => add(id)}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-dim hover:bg-raised hover:text-ink" title={`${name} — click or drag onto the canvas`}>
      <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', dot[sim])} aria-hidden /><span className="truncate">{name}</span>
    </button>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line p-2.5">
        <div className="relative"><Search size={14} className="absolute left-2.5 top-2.5 text-mute" /><input className={cx(inputCls, 'h-8 pl-8 text-[13px]')} placeholder="Search parts…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search parts" /></div>
        <div className="mt-2 flex gap-3 text-[11px] text-mute"><span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-ok" />full</span><span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-warn" />partial</span><span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-mute" />visual</span></div>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5 scroll-thin">
        {q ? (
          results.length ? results.map((d) => <Item key={d.id} id={d.id} name={d.name} sim={d.simSupport} />) : <p className="p-3 text-[13px] text-mute">No parts match “{q}”.</p>
        ) : (
          <>
            {recent.length > 0 && (
              <div className="mb-1"><p className="px-2 py-1.5 text-[11px] font-medium text-mute">Recently used</p>
                {recent.slice(0, 5).map((id) => { const d = getDef(id); return d && <Item key={id} id={id} name={d.name} sim={d.simSupport} />; })}
              </div>
            )}
            {CATEGORY_ORDER.map((cat) => {
              const items = results.filter((d) => d.category === cat);
              const open = openCats[cat];
              return (
                <div key={cat}>
                  <button onClick={() => setOpen((o) => ({ ...o, [cat]: !open }))} className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-[12px] font-medium text-dim hover:text-ink" aria-expanded={!!open}>
                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span className="flex-1 text-left">{cat}</span><span className="font-mono text-[11px] text-mute">{items.length}</span>
                  </button>
                  {open && <div className="pb-1 pl-2">{items.map((d) => <Item key={d.id} id={d.id} name={d.name} sim={d.simSupport} />)}</div>}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
