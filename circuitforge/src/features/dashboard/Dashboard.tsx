import { lazy, Suspense, useMemo } from 'react';
import { ArrowRight, Boxes, Calculator, CircuitBoard, Cpu, FolderOpen, Plus, Sparkles, Activity, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { useProjects } from '../../store/projects';
import { useUi } from '../../app/ui';
import { go } from '../../app/router';
import { allDefs, getDef } from '../../registry';
import { Button, EmptyState, Panel, SimBadge, Tag, toast } from '../../components/ui';
import { PROJECT_CATEGORIES } from '../../types/project';
import { TEMPLATES } from '../templates/templates';
import { newProject } from '../../store/projects';
import { timeAgo } from '../projects/ProjectsPage';

const Viewer = lazy(() => import('../../three/ComponentViewer'));

export function Dashboard() {
  const { projects, recentComponents, open, create } = useProjects();
  const setUi = useUi((s) => s.set);
  const list = useMemo(() => Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt), [projects]);
  const defs = allDefs();
  const stats = useMemo(() => {
    const parts = list.reduce((a, p) => a + p.circuit.components.length, 0);
    const wires = list.reduce((a, p) => a + p.circuit.wires.length, 0);
    const sims = list.flatMap((p) => p.simulations.map((s) => ({ ...s, project: p.name, pid: p.id }))).sort((a, b) => b.at - a.at);
    return { parts, wires, sims };
  }, [list]);
  const simCounts = { full: defs.filter((d) => d.simSupport === 'full').length, partial: defs.filter((d) => d.simSupport === 'partial').length, visual: defs.filter((d) => d.simSupport === 'visual').length };
  const hero = getDef('esp32-devkit')!;

  const startTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    create(newProject(t.name, t.category, t.summary, t.build(), t.id));
    toast('ok', `Opened template “${t.name}”`);
    go('studio');
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 p-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-panel grid-bg">
        <div className="grid items-center gap-2 md:grid-cols-[1.1fr_1fr]">
          <div className="space-y-4 p-7 md:p-9">
            <p className="text-[13px] font-medium text-cyan">Design · Connect · Code · Simulate · Engineer</p>
            <h2 className="text-[34px] font-bold leading-[1.08] tracking-tight [text-wrap:balance]">From idea to a working virtual prototype, in one project.</h2>
            <p className="max-w-lg text-[15px] text-dim">Wire real boards and parts with defined pins, run DC and transient simulation with honest safety checks, and keep every module working on the same project data.</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="primary" onClick={() => setUi({ newProjectOpen: true })}><Plus size={16} />New project</Button>
              {list[0] && <Button onClick={() => { open(list[0].id); go('studio'); }}><FolderOpen size={16} />Continue “{list[0].name.length > 22 ? `${list[0].name.slice(0, 22)}…` : list[0].name}”</Button>}
              <Button variant="ghost" onClick={() => startTemplate('env-monitor')}>Try the ESP32 monitor <ArrowRight size={15} /></Button>
            </div>
          </div>
          <div className="relative border-t border-line md:border-l md:border-t-0">
            <Suspense fallback={<div className="grid h-[300px] place-items-center text-[13px] text-mute">Loading 3D view…</div>}><Viewer def={hero} height={300} /></Suspense>
            <div className="pointer-events-none absolute bottom-3 left-4 text-[12px] text-dim"><span className="font-mono text-cyan">U1</span> {hero.name} · drag to orbit</div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Projects', value: list.length, sub: 'saved in this browser' },
          { label: 'Parts placed', value: stats.parts, sub: `${stats.wires} wires across projects` },
          { label: 'Simulation runs', value: stats.sims.length, sub: stats.sims[0] ? `last ${timeAgo(stats.sims[0].at)}` : 'none yet' },
          { label: 'Components in registry', value: defs.length, sub: `${simCounts.full} full · ${simCounts.partial} partial · ${simCounts.visual} visual` },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-panel px-4 py-3.5">
            <p className="text-[12px] text-mute">{s.label}</p>
            <p className="mt-1 font-mono text-[26px] font-medium tabular">{s.value}</p>
            <p className="text-[12px] text-dim">{s.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Recent projects" actions={<Button size="sm" variant="ghost" onClick={() => go('projects')}>All projects <ArrowRight size={14} /></Button>} bodyClass="p-0">
          {list.length === 0 ? (
            <div className="p-4"><EmptyState icon={<CircuitBoard size={20} />} title="Start your first project" body="Begin with a blank canvas or a featured project below. Work is saved automatically." action={<Button variant="primary" onClick={() => setUi({ newProjectOpen: true })}><Plus size={15} />New project</Button>} /></div>
          ) : (
            <ul>
              {list.slice(0, 6).map((p) => (
                <li key={p.id} className="border-b border-line last:border-0">
                  <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised" onClick={() => { open(p.id); go('studio'); }}>
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised text-cyan"><CircuitBoard size={17} /></div>
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="text-[12px] text-mute">{p.category} · {p.circuit.components.length} parts · {p.circuit.wires.length} wires</p></div>
                    <span className="whitespace-nowrap text-[12px] text-dim">{timeAgo(p.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-5">
          <Panel title="Quick tools" bodyClass="grid grid-cols-2 gap-2">
            {[
              { r: 'studio' as const, icon: CircuitBoard, label: 'Circuit Studio' },
              { r: 'library' as const, icon: Boxes, label: 'Component Library' },
              { r: 'calculators' as const, icon: Calculator, label: 'Calculators' },
              { r: 'mcu-lab' as const, icon: Cpu, label: 'Pinout Lab' },
              { r: 'assistant' as const, icon: Sparkles, label: 'AI Assistant' },
              { r: 'templates' as const, icon: FolderOpen, label: 'Project Library' },
            ].map((t) => (
              <button key={t.r} onClick={() => go(t.r)} className="flex items-center gap-2 rounded-lg border border-line bg-base px-3 py-2.5 text-[13px] hover:border-cyan/40 hover:text-cyan"><t.icon size={16} />{t.label}</button>
            ))}
          </Panel>
          <Panel title={<span className="flex items-center gap-2"><Activity size={15} />Simulation activity</span>} bodyClass="p-0">
            {stats.sims.length === 0 ? <p className="p-4 text-[13px] text-dim">Runs from Circuit Studio appear here with their outcome.</p> : (
              <ul className="max-h-56 overflow-auto scroll-thin">
                {stats.sims.slice(0, 8).map((s) => (
                  <li key={s.id} className="flex items-start gap-2.5 border-b border-line px-4 py-2.5 text-[13px] last:border-0">
                    {s.errors ? <XCircle size={15} className="mt-0.5 text-err" /> : s.warnings ? <AlertTriangle size={15} className="mt-0.5 text-warn" /> : <CheckCircle2 size={15} className="mt-0.5 text-ok" />}
                    <div className="min-w-0 flex-1"><p className="truncate"><span className="font-mono text-[12px] uppercase text-cyan">{s.kind}</span> · {s.project}</p><p className="truncate text-[12px] text-mute">{s.summary}</p></div>
                    <span className="whitespace-nowrap text-[11px] text-mute">{timeAgo(s.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Panel title="Project categories" bodyClass="flex flex-wrap gap-2">
          {PROJECT_CATEGORIES.map((c) => {
            const n = list.filter((p) => p.category === c).length;
            return <button key={c} onClick={() => go('projects')} className="rounded-lg border border-line bg-base px-3 py-1.5 text-[13px] hover:border-cyan/40">{c}<span className="ml-2 font-mono text-[12px] text-mute">{n}</span></button>;
          })}
        </Panel>
        <Panel title="Recently used components" bodyClass="flex flex-wrap gap-2">
          {recentComponents.length === 0 ? <p className="text-[13px] text-dim">Parts you place in Circuit Studio show up here.</p> :
            recentComponents.map((id) => { const d = getDef(id); return d && <button key={id} onClick={() => { useUi.getState().set({ libraryFocus: id }); go('library'); }} className="flex items-center gap-2 rounded-lg border border-line bg-base px-3 py-1.5 text-[13px] hover:border-cyan/40">{d.name}<SimBadge s={d.simSupport} short /></button>; })}
        </Panel>
      </div>

      <Panel title="Featured engineering projects" actions={<Button size="sm" variant="ghost" onClick={() => go('templates')}>Project Library <ArrowRight size={14} /></Button>} bodyClass="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((t) => (
          <article key={t.id} className="flex flex-col rounded-xl border border-line bg-base p-4">
            <div className="mb-2 flex flex-wrap gap-1.5"><Tag tone="cyan">{t.category}</Tag><Tag>{t.difficulty}</Tag><Tag tone={t.simStatus === 'Fully simulated' ? 'ok' : 'warn'}>{t.simStatus}</Tag></div>
            <h3 className="font-semibold">{t.name}</h3>
            <p className="mt-1 flex-1 text-[13px] text-dim">{t.summary}</p>
            <Button size="sm" className="mt-3 self-start" onClick={() => startTemplate(t.id)}>Open as new project <ArrowRight size={14} /></Button>
          </article>
        ))}
      </Panel>
    </div>
  );
}
