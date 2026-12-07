import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { create } from 'zustand';
import { X, CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import type { SimSupport } from '../../registry/types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'ghost' | 'outline' | 'danger';
export function Button({ variant = 'outline', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-9 px-3.5 text-sm',
        variant === 'primary' && 'bg-cyan text-bg hover:bg-cyan/85',
        variant === 'outline' && 'border border-line2 bg-raised/60 text-ink hover:border-cyan/50 hover:bg-raised',
        variant === 'ghost' && 'text-dim hover:text-ink hover:bg-raised',
        variant === 'danger' && 'border border-err/40 text-err hover:bg-err/10',
        className,
      )}
    />
  );
}

export function IconButton({ label, active, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...p}
      className={cx('grid h-8 w-8 place-items-center rounded-md text-dim transition-colors hover:bg-raised hover:text-ink disabled:opacity-30 disabled:pointer-events-none', active && 'bg-cyan/15 text-cyan', className)}
    />
  );
}

export function Panel({ title, actions, children, className, bodyClass }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cx('rounded-xl border border-line bg-panel', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
          <div className="flex items-center gap-1">{actions}</div>
        </header>
      )}
      <div className={cx('p-4', bodyClass)}>{children}</div>
    </section>
  );
}

const SIM_STYLE: Record<SimSupport, string> = {
  full: 'bg-ok/12 text-ok border-ok/30',
  partial: 'bg-warn/10 text-warn border-warn/30',
  visual: 'bg-mute/15 text-dim border-line2',
};
const SIM_TEXT: Record<SimSupport, string> = { full: 'Fully simulated', partial: 'Partially simulated', visual: 'Visual only' };
export function SimBadge({ s, short }: { s: SimSupport; short?: boolean }) {
  return <span className={cx('inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium', SIM_STYLE[s])}>{short ? { full: 'Sim', partial: 'Partial', visual: 'Visual' }[s] : SIM_TEXT[s]}</span>;
}

export function Tag({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'cyan' | 'warn' | 'err' | 'ok' }) {
  const t = { muted: 'bg-raised text-dim border-line2', cyan: 'bg-cyan/10 text-cyan border-cyan/30', warn: 'bg-warn/10 text-warn border-warn/30', err: 'bg-err/10 text-err border-err/30', ok: 'bg-ok/10 text-ok border-ok/30' }[tone];
  return <span className={cx('inline-flex items-center rounded border px-1.5 py-0.5 text-[11px]', t)}>{children}</span>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('fade-in max-h-[90vh] w-full overflow-auto rounded-xl border border-line2 bg-panel shadow-2xl scroll-thin', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}><X size={16} /></IconButton>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-dim">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-mute">{hint}</span>}
    </label>
  );
}

export const inputBase = 'rounded-md border border-line2 bg-base px-2.5 text-[14px] text-ink placeholder:text-mute focus:border-cyan/60 focus:outline-none';
export const inputCls = 'h-9 w-full rounded-md border border-line2 bg-base px-2.5 text-[14px] text-ink placeholder:text-mute focus:border-cyan/60 focus:outline-none';

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line2 px-6 py-10 text-center">
      <div className="grid h-11 w-11 place-items-center rounded-full bg-raised text-cyan">{icon}</div>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] text-dim">{body}</p>
      </div>
      {action}
    </div>
  );
}

/* ---------- toasts ---------- */
type ToastKind = 'ok' | 'err' | 'info' | 'warn';
interface Toast { id: number; kind: ToastKind; text: string }
const useToasts = create<{ list: Toast[]; push: (k: ToastKind, t: string) => void; drop: (id: number) => void }>((set) => ({
  list: [],
  push: (kind, text) => {
    const id = Date.now() + Math.random();
    set((s) => ({ list: [...s.list.slice(-3), { id, kind, text }] }));
    setTimeout(() => set((s) => ({ list: s.list.filter((t) => t.id !== id) })), kind === 'err' ? 6000 : 3200);
  },
  drop: (id) => set((s) => ({ list: s.list.filter((t) => t.id !== id) })),
}));
export const toast = (kind: ToastKind, text: string) => useToasts.getState().push(kind, text);

export function Toaster() {
  const { list, drop } = useToasts();
  const icon = { ok: <CheckCircle2 size={16} className="text-ok" />, err: <XCircle size={16} className="text-err" />, info: <Info size={16} className="text-cyan" />, warn: <AlertTriangle size={16} className="text-warn" /> };
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="fade-in pointer-events-auto flex max-w-sm items-start gap-2 rounded-lg border border-line2 bg-raised px-3 py-2.5 text-[13px] shadow-xl">
          {icon[t.kind]}<span className="flex-1">{t.text}</span>
          <button className="text-mute hover:text-ink" onClick={() => drop(t.id)} aria-label="Dismiss"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

/** Download a text file; falls back to clipboard where downloads are blocked (sandboxed previews). */
export async function saveText(filename: string, text: string, mime = 'application/json') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('ok', `Exported ${filename}`);
  } catch {
    try { await navigator.clipboard.writeText(text); toast('info', 'Download blocked here — copied to clipboard instead.'); }
    catch { toast('err', 'Could not download or copy the file in this browser.'); }
  }
}

export async function copyText(text: string, what = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast('ok', what); } catch { toast('err', 'Clipboard is not available here.'); }
}
