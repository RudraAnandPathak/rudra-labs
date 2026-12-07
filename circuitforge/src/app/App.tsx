import { lazy, Suspense, useEffect } from 'react';
import { PanelLeftClose, PanelLeftOpen, HardDrive, AlertTriangle, Keyboard } from 'lucide-react';
import { useRoute, go } from './router';
import { NAV } from './nav';
import { useUi } from './ui';
import { cx, IconButton, Toaster } from '../components/ui';
import { useActiveProject, isStorageAvailable, useProjects } from '../store/projects';
import { NewProjectDialog } from '../features/projects/NewProjectDialog';
import { ShortcutsDialog } from '../features/studio/ShortcutsDialog';
import { Dashboard } from '../features/dashboard/Dashboard';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { Calculators } from '../features/calculators/Calculators';
import { Foundation } from '../features/roadmap/Foundation';
import { TemplatesPage } from '../features/templates/TemplatesPage';
import { PinoutLab } from '../features/mcu/PinoutLab';
import { Assistant } from '../features/ai/Assistant';

const Studio = lazy(() => import('../features/studio/Studio'));
const LibraryPage = lazy(() => import('../features/library/LibraryPage'));

function Logo({ small }: { small?: boolean }) {
  return (
    <button onClick={() => go('dashboard')} className="flex items-center gap-2.5 text-left" aria-label="CircuitForge home">
      <svg viewBox="0 0 64 64" className="h-8 w-8 shrink-0" aria-hidden><rect width="64" height="64" rx="14" fill="#0b0f14" stroke="#1d2631" /><rect x="18" y="18" width="28" height="28" rx="4" fill="none" stroke="#22d3ee" strokeWidth="3" /><g stroke="#3b82f6" strokeWidth="3" strokeLinecap="round"><path d="M24 18v-8M32 18v-8M40 18v-8M24 46v8M32 46v8M40 46v8M18 24h-8M18 32h-8M18 40h-8M46 24h8M46 32h8M46 40h8" /></g><path d="M34 23l-7 10h6l-3 8 8-11h-6z" fill="#22d3ee" /></svg>
      {!small && <span><span className="block text-[15px] font-bold tracking-tight">CircuitForge</span><span className="block text-[11px] text-mute">by Rudra Labs</span></span>}
    </button>
  );
}

export default function App() {
  const route = useRoute();
  const { sidebarCollapsed: collapsed, set } = useUi();
  const project = useActiveProject();
  const lastSavedAt = useProjects((s) => s.lastSavedAt);
  const storageOk = isStorageAvailable();

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) set({ shortcutsOpen: true });
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); set({ sidebarCollapsed: !useUi.getState().sidebarCollapsed }); }
    };
    const narrow = window.matchMedia('(max-width: 899px)');
    const onNarrow = (e: MediaQueryListEvent) => set({ sidebarCollapsed: e.matches });
    window.addEventListener('keydown', k);
    narrow.addEventListener('change', onNarrow);
    return () => { window.removeEventListener('keydown', k); narrow.removeEventListener('change', onNarrow); };
  }, [set]);

  const current = NAV.find((n) => n.route === route);
  const groups = ['Workspace', 'Engineering', 'Coming next'] as const;

  return (
    <div className="flex h-full">
      <aside className={cx('flex shrink-0 flex-col border-r border-line bg-base transition-[width] duration-200', collapsed ? 'w-[60px]' : 'w-[232px]')}>
        <div className={cx('flex h-14 items-center border-b border-line', collapsed ? 'justify-center' : 'px-4')}><Logo small={collapsed} /></div>
        <nav className="flex-1 overflow-y-auto py-3 scroll-thin" aria-label="Modules">
          {groups.map((g) => (
            <div key={g} className="mb-3">
              {!collapsed && <p className="px-4 pb-1 text-[11px] font-medium text-mute">{g}</p>}
              {NAV.filter((n) => n.group === g).map((n) => (
                <a key={n.route} href={`#${n.route}`} title={collapsed ? n.label : undefined}
                  className={cx('mx-2 flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors', route === n.route ? 'bg-cyan/12 text-cyan' : 'text-dim hover:bg-raised hover:text-ink', collapsed && 'justify-center px-0')}>
                  <n.icon size={17} className="shrink-0" />
                  {!collapsed && <span className="flex-1 truncate">{n.label}</span>}
                  {!collapsed && n.phase && <span className="rounded bg-raised px-1 text-[10px] text-mute">P{n.phase}</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className={cx('flex border-t border-line p-2', collapsed ? 'flex-col items-center' : 'items-center justify-between')}>
          <IconButton label="Keyboard shortcuts (?)" onClick={() => set({ shortcutsOpen: true })}><Keyboard size={16} /></IconButton>
          <IconButton label={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'} onClick={() => set({ sidebarCollapsed: !collapsed })}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</IconButton>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-base/80 px-5">
          <h1 className="truncate text-[15px] font-semibold">{current?.label ?? 'Dashboard'}</h1>
          {project && <><span className="text-line2">/</span><button onClick={() => go('studio')} className="truncate text-[13px] text-dim hover:text-ink">{project.name}</button></>}
          <div className="ml-auto flex items-center gap-3 text-[12px]">
            {storageOk ? (
              <span className="flex items-center gap-1.5 text-mute" title="Projects are saved automatically in this browser's local storage.">
                <HardDrive size={14} /><span className="hidden sm:inline">Saved in this browser{lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-warn" title="Browser storage is blocked; export projects to keep them."><AlertTriangle size={14} /><span className="hidden sm:inline">Storage unavailable — export to keep work</span></span>
            )}
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto scroll-thin">
          <Suspense fallback={<div className="grid h-full place-items-center text-dim">Loading module…</div>}>
            {route === 'dashboard' && <Dashboard />}
            {route === 'projects' && <ProjectsPage />}
            {route === 'studio' && <Studio />}
            {route === 'library' && <LibraryPage />}
            {route === 'calculators' && <Calculators />}
            {route === 'templates' && <TemplatesPage />}
            {route === 'mcu-lab' && <PinoutLab />}
            {route === 'assistant' && <Assistant />}
            {current?.phase && <Foundation route={route} />}
          </Suspense>
        </main>
      </div>
      <NewProjectDialog />
      <ShortcutsDialog />
      <Toaster />
    </div>
  );
}
