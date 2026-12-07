import { useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, Redo2, MousePointer2, Hand, RotateCw, Trash2, Copy, ClipboardPaste, ZoomIn, ZoomOut, Maximize, Play, Zap, Download, Upload, Save, PanelLeft, PanelRight, FileText, Plus, FolderOpen } from 'lucide-react';
import { useActiveProject, useProjects, newProject } from '../../store/projects';
import { useEditor, type ViewMode } from './editorStore';
import { Canvas, fitToContent, viewport } from './Canvas';
import { Palette } from './Palette';
import { Inspector } from './Inspector';
import { SimPanel } from './SimPanel';
import { simulate } from '../../sim/solver';
import { runErc } from '../../sim/erc';
import { Button, cx, EmptyState, IconButton, saveText, toast } from '../../components/ui';
import { copySelection, cutSelection, deleteSelection, duplicateSelection, nudge, paste, rotateSelection, selectAll } from './actions';
import { bomCsv, canvasSvg, docsMarkdown, fileBase } from './exporters';
import { exportProject, timeAgo } from '../projects/ProjectsPage';
import { parseProjectFile } from '../../lib/validate';
import { useUi } from '../../app/ui';
import { TEMPLATES } from '../templates/templates';
import { go } from '../../app/router';

export default function Studio() {
  const project = useActiveProject();
  const { projects, open } = useProjects();
  const setUi = useUi((s) => s.set);
  if (!project) {
    const list = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt);
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-8">
        <EmptyState icon={<FolderOpen size={20} />} title="Open a project to start designing" body="Circuit Studio edits the active project. Pick one, create a new one, or start from a template." action={<Button variant="primary" onClick={() => setUi({ newProjectOpen: true })}><Plus size={15} />New project</Button>} />
        {list.length > 0 && <div className="rounded-xl border border-line">{list.slice(0, 8).map((p) => <button key={p.id} onClick={() => open(p.id)} className="flex w-full items-center justify-between border-b border-line px-4 py-2.5 text-left text-[13px] last:border-0 hover:bg-raised"><span className="font-medium">{p.name}</span><span className="text-mute">{timeAgo(p.updatedAt)}</span></button>)}</div>}
        <div className="flex flex-wrap gap-2">{TEMPLATES.slice(0, 4).map((t) => <Button key={t.id} size="sm" onClick={() => useProjects.getState().create(newProject(t.name, t.category, t.summary, t.build(), t.id))}>{t.name}</Button>)}<Button size="sm" variant="ghost" onClick={() => go('templates')}>All templates</Button></div>
      </div>
    );
  }
  return <Workspace key={project.id} />;
}

function Workspace() {
  const project = useActiveProject()!;
  const { undo, redo, history, logSimulation, markSaved, create } = useProjects();
  const ed = useEditor();
  const { view, tool, live, result, paletteOpen, inspectorOpen, bottomOpen, inspectorWidth, set } = ed;
  const [bottomH, setBottomH] = useState(230);
  const [exportOpen, setExportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const circuit = project.circuit;

  const erc = useMemo(() => runErc(circuit), [circuit]);

  // Fit once when a project opens.
  useEffect(() => { set({ selected: [], selectedWire: null, wireStart: null, result: useEditor.getState().live ? simulate(circuit) : null, transient: null }); const t = setTimeout(() => fitToContent(circuit), 30); return () => clearTimeout(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [project.id]);

  // Live mode re-solves on every change; otherwise stale results are cleared on edit.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (live) set({ result: simulate(circuit) }); else set({ result: null });
  }, [circuit, live, set]);

  const runDc = () => {
    const r = simulate(circuit);
    set({ result: r, bottomOpen: true, bottomTab: r.ok ? 'results' : 'messages' });
    const e = r.messages.filter((m) => m.level === 'error').length, w = r.messages.filter((m) => m.level === 'warning').length;
    logSimulation({ kind: 'dc', ok: r.ok, summary: `${Object.keys(r.parts).length} parts solved, ${r.iterations} iterations`, errors: e, warnings: w });
    toast(e ? 'err' : w ? 'warn' : 'ok', e ? `Simulation found ${e} error(s).` : w ? `Simulation finished with ${w} warning(s).` : 'DC simulation completed with no issues.');
  };
  const toggleLive = () => {
    const next = !useEditor.getState().live;
    set({ live: next, result: next ? simulate(circuit) : null });
    if (next) logSimulation({ kind: 'dc', ok: true, summary: 'Live simulation started', errors: 0, warnings: 0 });
  };
  const save = () => { markSaved(); toast('ok', 'Saved in this browser. Use Export → Project JSON to keep a file copy.'); };
  const zoomBy = (f: number) => { const { zoom, pan } = useEditor.getState(); const nz = Math.min(Math.max(zoom * f, 0.2), 4); const cx0 = viewport.w / 2, cy0 = viewport.h / 2; set({ zoom: nz, pan: { x: cx0 - ((cx0 - pan.x) / zoom) * nz, y: cy0 - ((cy0 - pan.y) / zoom) * nz } }); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
      if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
      else if (mod && key === 'c') { e.preventDefault(); copySelection(); }
      else if (mod && key === 'x') { e.preventDefault(); cutSelection(); }
      else if (mod && key === 'v') { e.preventDefault(); paste(); }
      else if (mod && key === 'd') { e.preventDefault(); duplicateSelection(); }
      else if (mod && key === 'a') { e.preventDefault(); selectAll(); }
      else if (mod && key === 's') { e.preventDefault(); save(); }
      else if (mod && key === 'enter') { e.preventDefault(); runDc(); }
      else if (mod) return;
      else if (key === 'delete' || key === 'backspace') { e.preventDefault(); deleteSelection(); }
      else if (key === 'r') rotateSelection();
      else if (key === 'escape') set({ wireStart: null, selected: [], selectedWire: null });
      else if (key === 'f') fitToContent(useProjects.getState().projects[project.id].circuit);
      else if (key === 'l') toggleLive();
      else if (key === 'h') set({ tool: useEditor.getState().tool === 'pan' ? 'select' : 'pan' });
      else if (key === '1' || key === '2' || key === '3') set({ view: (['schematic', 'breadboard', 'pcb'] as ViewMode[])[Number(key) - 1] });
      else if (key === '+' || key === '=') zoomBy(1.2);
      else if (key === '-') zoomBy(1 / 1.2);
      else if (key.startsWith('arrow')) { e.preventDefault(); const s = e.shiftKey ? 50 : 10; nudge(key === 'arrowleft' ? -s : key === 'arrowright' ? s : 0, key === 'arrowup' ? -s : key === 'arrowdown' ? s : 0); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const startResize = (kind: 'right' | 'bottom') => (e: React.PointerEvent) => {
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, w0 = inspectorWidth, h0 = bottomH;
    const mv = (ev: PointerEvent) => kind === 'right' ? set({ inspectorWidth: Math.min(Math.max(w0 - (ev.clientX - sx), 260), 560) }) : setBottomH(Math.min(Math.max(h0 - (ev.clientY - sy), 120), 520));
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };

  const onImport = async (f?: File) => {
    if (!f) return;
    const res = parseProjectFile(await f.text());
    if (!res.project) return toast('err', res.error ?? 'Import failed');
    create(res.project); toast('ok', `Imported “${res.project.name}” as a new project`); res.warnings.forEach((w) => toast('warn', w));
    if (fileRef.current) fileRef.current.value = '';
  };

  const exp = (kind: 'json' | 'svg' | 'bom' | 'md') => {
    setExportOpen(false);
    const base = fileBase(project);
    if (kind === 'json') exportProject(project);
    if (kind === 'svg') { const s = canvasSvg(); if (s) saveText(`${base}-${view}.svg`, s, 'image/svg+xml'); }
    if (kind === 'bom') saveText(`${base}-bom.csv`, bomCsv(project), 'text/csv');
    if (kind === 'md') saveText(`${base}-documentation.md`, docsMarkdown(project), 'text/markdown');
  };

  const errors = erc.filter((m) => m.level === 'error').length + (result?.messages.filter((m) => m.level === 'error').length ?? 0);

  return (
    <div className="flex h-full flex-col">
      {/* toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-line bg-panel px-2 py-1">
        <IconButton label="Toggle parts palette" active={paletteOpen} onClick={() => set({ paletteOpen: !paletteOpen })}><PanelLeft size={16} /></IconButton>
        <Sep />
        <IconButton label="Undo (Ctrl+Z)" disabled={!history.past.length} onClick={undo}><Undo2 size={16} /></IconButton>
        <IconButton label="Redo (Ctrl+Shift+Z)" disabled={!history.future.length} onClick={redo}><Redo2 size={16} /></IconButton>
        <Sep />
        <IconButton label="Select tool" active={tool === 'select'} onClick={() => set({ tool: 'select' })}><MousePointer2 size={16} /></IconButton>
        <IconButton label="Pan tool (H)" active={tool === 'pan'} onClick={() => set({ tool: 'pan' })}><Hand size={16} /></IconButton>
        <IconButton label="Rotate (R)" disabled={!ed.selected.length} onClick={rotateSelection}><RotateCw size={16} /></IconButton>
        <IconButton label="Copy (Ctrl+C)" disabled={!ed.selected.length} onClick={copySelection}><Copy size={16} /></IconButton>
        <IconButton label="Paste (Ctrl+V)" disabled={!ed.clipboard} onClick={paste}><ClipboardPaste size={16} /></IconButton>
        <IconButton label="Delete (Del)" disabled={!ed.selected.length && !ed.selectedWire} onClick={deleteSelection}><Trash2 size={16} /></IconButton>
        <Sep />
        <IconButton label="Zoom out (−)" onClick={() => zoomBy(1 / 1.2)}><ZoomOut size={16} /></IconButton>
        <IconButton label="Zoom in (+)" onClick={() => zoomBy(1.2)}><ZoomIn size={16} /></IconButton>
        <IconButton label="Fit to view (F)" onClick={() => fitToContent(circuit)}><Maximize size={16} /></IconButton>
        <Sep />
        <div className="flex rounded-md border border-line2 p-0.5" role="group" aria-label="View mode">
          {(['schematic', 'breadboard', 'pcb'] as ViewMode[]).map((v, i) => <button key={v} onClick={() => set({ view: v })} title={`${v === 'pcb' ? 'PCB-style' : v[0].toUpperCase() + v.slice(1)} view (${i + 1})`} className={cx('h-7 rounded px-2.5 text-[12px] capitalize', view === v ? 'bg-cyan/15 text-cyan' : 'text-dim hover:text-ink')}>{v === 'pcb' ? 'PCB' : v}</button>)}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant={live ? 'primary' : 'outline'} onClick={toggleLive} title="Live simulation (L)"><Zap size={14} />{live ? 'Live on' : 'Live'}</Button>
          <Button size="sm" onClick={runDc} title="Run DC simulation (Ctrl+Enter)"><Play size={14} />Run DC</Button>
          <Sep />
          <IconButton label="Save checkpoint (Ctrl+S)" onClick={save}><Save size={16} /></IconButton>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          <IconButton label="Import project JSON" onClick={() => fileRef.current?.click()}><Upload size={16} /></IconButton>
          <div className="relative">
            <IconButton label="Export" active={exportOpen} onClick={() => setExportOpen(!exportOpen)}><Download size={16} /></IconButton>
            {exportOpen && (
              <div className="fade-in absolute right-0 top-9 z-30 w-60 rounded-lg border border-line2 bg-raised p-1 shadow-xl" onMouseLeave={() => setExportOpen(false)}>
                {[['json', 'Project file (.json)', 'Re-importable, full fidelity'], ['svg', `Circuit diagram (.svg)`, `Current ${view} view`], ['bom', 'Bill of materials (.csv)', 'Grouped by part and value'], ['md', 'Project documentation (.md)', 'BOM, netlist, pin map, ERC, DC results']].map(([k, l, s]) => (
                  <button key={k} onClick={() => exp(k as 'json')} className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-panel"><FileText size={15} className="mt-0.5 text-cyan" /><span><span className="block text-[13px]">{l}</span><span className="block text-[11px] text-mute">{s}</span></span></button>
                ))}
              </div>
            )}
          </div>
          <IconButton label="Toggle inspector" active={inspectorOpen} onClick={() => set({ inspectorOpen: !inspectorOpen })}><PanelRight size={16} /></IconButton>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {paletteOpen && <aside className="w-[220px] shrink-0 border-r border-line bg-base">{<Palette />}</aside>}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <Canvas circuit={circuit} messages={[...erc, ...(result?.messages ?? [])]} />
            {live && <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-cyan/40 bg-panel/90 px-2.5 py-1 text-[12px] text-cyan"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan" />Live DC simulation · click switches and logic inputs</div>}
            {view !== 'schematic' && <div className="pointer-events-none absolute right-3 top-3 max-w-xs rounded-lg border border-line2 bg-panel/90 px-2.5 py-1.5 text-[11px] text-dim">{view === 'breadboard' ? 'Breadboard-style skin of the same circuit. Breadboard strip connectivity is not modelled yet — wires define connections.' : 'PCB-oriented preview: footprints as pads, wires as traces. Routing, layers and DRC arrive in PCB Studio (Phase 7).'}</div>}
          </div>
          <div className="h-1 shrink-0 cursor-row-resize bg-line hover:bg-cyan/50" onPointerDown={startResize('bottom')} role="separator" aria-orientation="horizontal" aria-label="Resize results panel" />
          <div className="shrink-0 bg-panel" style={{ height: bottomOpen ? bottomH : 37 }}><SimPanel project={project} erc={erc} /></div>
        </div>
        {inspectorOpen && (
          <>
            <div className="w-1 shrink-0 cursor-col-resize bg-line hover:bg-cyan/50" onPointerDown={startResize('right')} role="separator" aria-orientation="vertical" aria-label="Resize inspector" />
            <aside className="shrink-0 overflow-y-auto bg-panel scroll-thin" style={{ width: inspectorWidth }}>
              {errors > 0 && <button onClick={() => set({ bottomOpen: true, bottomTab: 'messages' })} className="flex w-full items-center gap-2 border-b border-err/30 bg-err/10 px-4 py-2 text-left text-[12px] text-err">{errors} electrical error(s) — view checks</button>}
              <Inspector project={project} />
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

const Sep = () => <span className="mx-1 h-5 w-px bg-line2" aria-hidden />;
