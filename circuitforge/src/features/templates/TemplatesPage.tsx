import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { TEMPLATES } from './templates';
import { getDef } from '../../registry';
import { newProject, useProjects } from '../../store/projects';
import { go } from '../../app/router';
import { Button, cx, inputBase, inputCls, Tag, toast } from '../../components/ui';
import { PROJECT_CATEGORIES } from '../../types/project';

export function TemplatesPage() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const create = useProjects((s) => s.create);
  const list = useMemo(() => TEMPLATES.filter((t) => (cat === 'All' || t.category === cat) && `${t.name} ${t.summary}`.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  const open = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    create(newProject(t.name, t.category, t.summary, t.build(), t.id));
    toast('ok', `Opened “${t.name}” as a new project`);
    go('studio');
  };
  return (
    <div className="mx-auto max-w-[1240px] space-y-5 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs"><Search size={15} className="absolute left-2.5 top-2.5 text-mute" /><input className={cx(inputCls, 'pl-8')} placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search project library" /></div>
        <select className={cx(inputBase, 'h-9 w-auto')} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option>All</option>{PROJECT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <p className="ml-auto text-[12px] text-mute">{TEMPLATES.length} projects in this release · source code and cost estimates arrive with Code Studio (Phase 3)</p>
      </div>
      {list.length === 0 && <p className="rounded-xl border border-dashed border-line2 p-8 text-center text-[13px] text-dim">No library projects in this category yet.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((t) => {
          const c = t.build();
          const parts = new Map<string, number>();
          c.components.forEach((x) => parts.set(x.type, (parts.get(x.type) ?? 0) + 1));
          return (
            <article key={t.id} className="flex flex-col rounded-xl border border-line bg-panel p-5">
              <div className="mb-2 flex flex-wrap gap-1.5"><Tag tone="cyan">{t.category}</Tag><Tag>{t.difficulty}</Tag><Tag tone={t.simStatus === 'Fully simulated' ? 'ok' : 'warn'}>{t.simStatus}</Tag></div>
              <h3 className="text-[18px] font-semibold">{t.name}</h3>
              <p className="mt-1 text-[14px] text-dim">{t.summary}</p>
              <h4 className="mt-4 text-[12px] font-medium text-mute">Working principle</h4>
              <p className="mt-1 text-[13px]">{t.principle}</p>
              <h4 className="mt-4 text-[12px] font-medium text-mute">Components</h4>
              <ul className="mt-1 flex flex-wrap gap-1.5">{[...parts].map(([type, n]) => <li key={type} className="rounded-md border border-line bg-base px-2 py-0.5 text-[12px]">{n}× {getDef(type)?.name}</li>)}</ul>
              <h4 className="mt-4 text-[12px] font-medium text-mute">Try this</h4>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-dim">{t.tryThis.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4"><span className="text-[12px] text-mute">{c.components.length} parts · {c.wires.length} wires</span><Button size="sm" variant="primary" onClick={() => open(t.id)}>Open as new project <ArrowRight size={14} /></Button></div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
