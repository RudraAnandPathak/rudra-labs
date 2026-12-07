import { useState } from 'react';
import { useUi } from '../../app/ui';
import { go } from '../../app/router';
import { Button, Field, inputCls, Modal, toast, cx } from '../../components/ui';
import { newProject, useProjects } from '../../store/projects';
import { PROJECT_CATEGORIES, type ProjectCategory } from '../../types/project';
import { TEMPLATES } from '../templates/templates';

export function NewProjectDialog() {
  const { newProjectOpen, set } = useUi();
  const create = useProjects((s) => s.create);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState<ProjectCategory>('Electronics');
  const [tpl, setTpl] = useState<string>('');

  const close = () => set({ newProjectOpen: false });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = TEMPLATES.find((x) => x.id === tpl);
    const p = newProject(name || t?.name || 'Untitled project', t?.category ?? cat, desc || t?.summary || '', t?.build(), t?.id);
    create(p);
    toast('ok', `Created “${p.name}”`);
    setName(''); setDesc(''); setTpl('');
    close();
    go('studio');
  };

  return (
    <Modal open={newProjectOpen} onClose={close} title="New project">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Project name"><input autoFocus className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Greenhouse monitor" maxLength={120} /></Field>
        <Field label="Category">
          <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value as ProjectCategory)} disabled={!!tpl}>
            {PROJECT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Description (optional)"><textarea className={cx(inputCls, 'h-20 py-2')} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={4000} /></Field>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-dim">Start from</p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <button type="button" onClick={() => setTpl('')} className={cx('rounded-lg border px-3 py-2 text-left text-[13px]', !tpl ? 'border-cyan/60 bg-cyan/10' : 'border-line2 hover:border-line2 hover:bg-raised')}>Blank canvas</button>
            {TEMPLATES.map((t) => (
              <button type="button" key={t.id} onClick={() => setTpl(t.id)} className={cx('rounded-lg border px-3 py-2 text-left text-[13px]', tpl === t.id ? 'border-cyan/60 bg-cyan/10' : 'border-line2 hover:bg-raised')}>
                {t.name}<span className="block text-[11px] text-mute">{t.category} · {t.simStatus}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary">Create project</Button>
        </div>
      </form>
    </Modal>
  );
}
