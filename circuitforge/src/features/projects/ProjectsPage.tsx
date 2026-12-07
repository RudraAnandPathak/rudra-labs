import { useMemo, useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Pencil, Plus, Search, Trash2, Upload, Cloud } from 'lucide-react';
import { useProjects } from '../../store/projects';
import { useUi } from '../../app/ui';
import { go } from '../../app/router';
import { Button, EmptyState, IconButton, inputBase, inputCls, Modal, Panel, saveText, Tag, toast, Field, cx } from '../../components/ui';
import { parseProjectFile } from '../../lib/validate';
import { PROJECT_CATEGORIES, type Project, type ProjectCategory } from '../../types/project';
import { CloudSync } from './CloudSync';

export const timeAgo = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};

export function exportProject(p: Project) {
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  saveText(`${slug}.circuitforge.json`, JSON.stringify({ format: 'circuitforge-project', exportedAt: new Date().toISOString(), project: p }, null, 2));
}

export function ProjectsPage() {
  const { projects, open, remove, duplicate, updateMeta, create } = useProjects();
  const setUi = useUi((s) => s.set);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('All');
  const [editing, setEditing] = useState<Project | null>(null);
  const [confirmDel, setConfirmDel] = useState<Project | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useMemo(() => Object.values(projects)
    .filter((p) => (cat === 'All' || p.category === cat) && `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt), [projects, q, cat]);

  const onImport = async (f?: File) => {
    if (!f) return;
    if (!/\.json$/i.test(f.name)) return toast('err', 'Choose a .json project file.');
    const res = parseProjectFile(await f.text());
    if (res.error || !res.project) return toast('err', res.error ?? 'Import failed.');
    create(res.project);
    toast('ok', `Imported “${res.project.name}”`);
    res.warnings.forEach((w) => toast('warn', w));
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-5 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search size={15} className="absolute left-2.5 top-2.5 text-mute" />
          <input className={cx(inputCls, 'pl-8')} placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
        </div>
        <select className={cx(inputBase, 'h-9 w-auto')} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option>All</option>{PROJECT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="ml-auto flex gap-2">
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          <Button onClick={() => fileRef.current?.click()}><Upload size={15} />Import</Button>
          <Button variant="primary" onClick={() => setUi({ newProjectOpen: true })}><Plus size={15} />New project</Button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<FolderOpen size={20} />} title={Object.keys(projects).length ? 'No projects match' : 'No projects yet'}
          body={Object.keys(projects).length ? 'Try another search or category.' : 'Create a project from a blank canvas or a template. Everything you build is saved automatically in this browser.'}
          action={<Button variant="primary" onClick={() => setUi({ newProjectOpen: true })}><Plus size={15} />New project</Button>} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-[13px]">
            <thead className="bg-panel text-left text-[12px] text-mute">
              <tr><th className="px-4 py-2.5 font-medium">Project</th><th className="px-3 font-medium">Category</th><th className="px-3 text-right font-medium">Parts</th><th className="px-3 text-right font-medium">Wires</th><th className="px-3 font-medium">Updated</th><th className="w-44" /></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-t border-line bg-base hover:bg-panel">
                  <td className="px-4 py-2.5">
                    <button className="text-left font-medium hover:text-cyan" onClick={() => { open(p.id); go('studio'); }}>{p.name}</button>
                    {p.description && <p className="max-w-md truncate text-[12px] text-mute">{p.description}</p>}
                  </td>
                  <td className="px-3"><Tag>{p.category}</Tag></td>
                  <td className="px-3 text-right tabular">{p.circuit.components.length}</td>
                  <td className="px-3 text-right tabular">{p.circuit.wires.length}</td>
                  <td className="whitespace-nowrap px-3 text-dim">{timeAgo(p.updatedAt)}</td>
                  <td className="px-2">
                    <div className="flex justify-end">
                      <IconButton label="Open in Circuit Studio" onClick={() => { open(p.id); go('studio'); }}><FolderOpen size={15} /></IconButton>
                      <IconButton label="Rename / edit details" onClick={() => setEditing(p)}><Pencil size={15} /></IconButton>
                      <IconButton label="Duplicate" onClick={() => { duplicate(p.id); toast('ok', 'Project duplicated'); }}><Copy size={15} /></IconButton>
                      <IconButton label="Export JSON" onClick={() => exportProject(p)}><Download size={15} /></IconButton>
                      <IconButton label="Delete" className="hover:text-err" onClick={() => setConfirmDel(p)}><Trash2 size={15} /></IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Panel title={<span className="flex items-center gap-2"><Cloud size={15} />Cloud sync</span>}><CloudSync /></Panel>

      <EditDialog p={editing} onClose={() => setEditing(null)} onSave={(patch) => { if (editing) updateMeta(editing.id, patch); setEditing(null); toast('ok', 'Project updated'); }} />
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete project?">
        <p className="text-[14px] text-dim">“{confirmDel?.name}” and its circuit will be removed from this browser. This cannot be undone — export it first if you may need it.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDel(null)}>Cancel</Button>
          <Button variant="outline" onClick={() => confirmDel && exportProject(confirmDel)}><Download size={15} />Export first</Button>
          <Button variant="danger" onClick={() => { if (confirmDel) { remove(confirmDel.id); toast('ok', 'Project deleted'); } setConfirmDel(null); }}><Trash2 size={15} />Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

function EditDialog({ p, onClose, onSave }: { p: Project | null; onClose: () => void; onSave: (patch: Partial<Project>) => void }) {
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [cat, setCat] = useState<ProjectCategory>('Electronics');
  const [key, setKey] = useState<string | null>(null);
  if (p && key !== p.id) { setKey(p.id); setName(p.name); setDesc(p.description); setCat(p.category); }
  return (
    <Modal open={!!p} onClose={onClose} title="Project details">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return toast('err', 'Name cannot be empty.'); onSave({ name: name.trim(), description: desc, category: cat }); }}>
        <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
        <Field label="Category"><select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value as ProjectCategory)}>{PROJECT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Description"><textarea className={cx(inputCls, 'h-24 py-2')} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={4000} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save</Button></div>
      </form>
    </Modal>
  );
}
