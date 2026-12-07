import { useUi } from '../../app/ui';
import { Modal } from '../../components/ui';

const ROWS: [string, string][] = [
  ['Drag from pin → pin', 'Create a wire (or click one pin, then another)'],
  ['Click / Shift-click', 'Select / add to selection'],
  ['Drag on empty canvas', 'Box select (Shift adds)'],
  ['Space + drag · middle-drag · H', 'Pan (H toggles the hand tool)'],
  ['Mouse wheel', 'Zoom around the cursor'],
  ['R', 'Rotate selection 90°'],
  ['Delete / Backspace', 'Delete selection or wire'],
  ['Arrow keys (Shift = ×5)', 'Nudge selection by one grid step'],
  ['Ctrl+Z · Ctrl+Shift+Z / Ctrl+Y', 'Undo · redo'],
  ['Ctrl+C · Ctrl+X · Ctrl+V · Ctrl+D', 'Copy · cut · paste · duplicate'],
  ['Ctrl+A', 'Select all'],
  ['Ctrl+S', 'Save checkpoint (projects also autosave)'],
  ['F', 'Fit circuit to view'],
  ['L', 'Toggle live simulation'],
  ['Ctrl+Enter', 'Run DC simulation'],
  ['1 · 2 · 3', 'Schematic · breadboard · PCB-style view'],
  ['Esc', 'Cancel wire / clear selection'],
  ['Ctrl+B', 'Collapse sidebar'],
  ['?', 'This list'],
];

export function ShortcutsDialog() {
  const { shortcutsOpen, set } = useUi();
  return (
    <Modal open={shortcutsOpen} onClose={() => set({ shortcutsOpen: false })} title="Keyboard shortcuts">
      <table className="w-full text-[13px]"><tbody>
        {ROWS.map(([k, v]) => <tr key={k} className="border-b border-line last:border-0"><td className="py-1.5 pr-4 font-mono text-[12px] text-cyan">{k}</td><td className="py-1.5 text-dim">{v}</td></tr>)}
      </tbody></table>
    </Modal>
  );
}
