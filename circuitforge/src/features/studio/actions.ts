import { useProjects, nextRef } from '../../store/projects';
import { useEditor } from './editorStore';
import { getDef } from '../../registry';
import { uid } from '../../lib/id';
import type { Circuit, ComponentInstance } from '../../types/project';
import { toast } from '../../components/ui';

const circuit = (): Circuit | undefined => { const s = useProjects.getState(); return s.activeId ? s.projects[s.activeId]?.circuit : undefined; };

export function deleteSelection() {
  const { selected, selectedWire, set } = useEditor.getState();
  const { editCircuit } = useProjects.getState();
  if (selectedWire) { editCircuit((c) => ({ ...c, wires: c.wires.filter((w) => w.id !== selectedWire) })); set({ selectedWire: null }); return; }
  if (!selected.length) return;
  editCircuit((c) => ({ components: c.components.filter((x) => !selected.includes(x.id)), wires: c.wires.filter((w) => !selected.includes(w.from.inst) && !selected.includes(w.to.inst)) }));
  set({ selected: [] });
}

export function rotateSelection() {
  const { selected } = useEditor.getState();
  if (!selected.length) return;
  useProjects.getState().editCircuit((c) => ({ ...c, components: c.components.map((x) => (selected.includes(x.id) ? { ...x, rotation: (((x.rotation + 90) % 360) as ComponentInstance['rotation']) } : x)) }));
}

function pasteClip(clip: { components: ComponentInstance[]; wires: Circuit['wires'] }, offset = 40) {
  const { editCircuit } = useProjects.getState();
  const map = new Map<string, string>();
  const ids: string[] = [];
  editCircuit((c) => {
    const comps = [...c.components];
    for (const x of clip.components) {
      const def = getDef(x.type); if (!def) continue;
      const id = uid(); map.set(x.id, id); ids.push(id);
      comps.push({ ...structuredClone(x), id, ref: nextRef({ components: comps, wires: [] }, def.refPrefix), x: x.x + offset, y: x.y + offset });
    }
    const wires = clip.wires.filter((w) => map.has(w.from.inst) && map.has(w.to.inst)).map((w) => ({ ...w, id: uid(), from: { ...w.from, inst: map.get(w.from.inst)! }, to: { ...w.to, inst: map.get(w.to.inst)! } }));
    return { components: comps, wires: [...c.wires, ...wires] };
  });
  useEditor.getState().set({ selected: ids, selectedWire: null });
}

function selectionClip() {
  const c = circuit(); const { selected } = useEditor.getState();
  if (!c || !selected.length) return null;
  return { components: c.components.filter((x) => selected.includes(x.id)), wires: c.wires.filter((w) => selected.includes(w.from.inst) && selected.includes(w.to.inst)) };
}

export function copySelection() {
  const clip = selectionClip();
  if (!clip) return;
  useEditor.getState().set({ clipboard: structuredClone(clip) });
  toast('info', `Copied ${clip.components.length} part(s)`);
}
export function cutSelection() { copySelection(); deleteSelection(); }
export function paste() {
  const clip = useEditor.getState().clipboard;
  if (!clip) return toast('info', 'Clipboard is empty — copy parts first (Ctrl+C).');
  pasteClip(clip);
  useEditor.getState().set({ clipboard: { components: clip.components.map((x) => ({ ...x, x: x.x + 40, y: x.y + 40 })), wires: clip.wires } });
}
export function duplicateSelection() { const clip = selectionClip(); if (clip) pasteClip(clip); }
export function selectAll() { const c = circuit(); if (c) useEditor.getState().set({ selected: c.components.map((x) => x.id), selectedWire: null }); }
export function nudge(dx: number, dy: number) {
  const { selected } = useEditor.getState();
  if (!selected.length) return;
  useProjects.getState().editCircuit((c) => ({ ...c, components: c.components.map((x) => (selected.includes(x.id) ? { ...x, x: x.x + dx, y: x.y + dy } : x)) }));
}
