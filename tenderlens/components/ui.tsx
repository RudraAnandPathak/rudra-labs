"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X, Loader2, CircleAlert, CircleCheck } from "lucide-react";

/* ---------- toasts ---------- */
interface ToastItem { id: number; text: string; kind: "ok" | "err" | "info" }
const ToastCtx = createContext<(text: string, kind?: ToastItem["kind"]) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, kind: ToastItem["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-3), { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === "err" ? 7000 : 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast rise ${t.kind === "err" ? "err" : t.kind === "ok" ? "ok" : ""}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- focus-trapped dialog and drawer ---------- */
function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter((x) => !x.hasAttribute("disabled"));
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab") {
        const f = focusables(); if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);
  return ref;
}
export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useDialog(open, onClose); const id = useId();
  if (!open) return null;
  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden />
      <div className="modal rise" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <div className="flex items-start justify-between gap-4 mb-4"><h2 id={id} className="text-xl">{title}</h2><button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="grid gap-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 mt-6">{footer}</div>}
      </div>
    </>
  );
}
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useDialog(open, onClose); const id = useId();
  if (!open) return null;
  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden />
      <aside className="drawer rise" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <div className="flex items-start justify-between gap-4 mb-4"><h2 id={id} className="text-lg">{title}</h2><button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </aside>
    </>
  );
}
export function Confirm({ open, onClose, onConfirm, title, body, confirmLabel, danger }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; confirmLabel: string; danger?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button></>}>
      <div className="t2">{body}</div>
    </Modal>
  );
}

/* ---------- small pieces ---------- */
export const Spinner = ({ size = 16 }: { size?: number }) => <Loader2 size={size} className="spin" aria-hidden />;
export function Busy({ label = "Loading" }: { label?: string }) { return <div className="flex items-center gap-2 mute py-8 justify-center" role="status"><Spinner /> {label}</div>; }
export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty">{icon && <div className="mute" aria-hidden>{icon}</div>}<h3 className="text-lg">{title}</h3>{children && <p className="mute prose-narrow">{children}</p>}{action}</div>;
}
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="card card-pad flex items-start gap-3" role="alert" style={{ borderColor: "color-mix(in srgb, var(--bad) 50%, transparent)" }}><CircleAlert className="shrink-0" style={{ color: "var(--bad)" }} size={20} /><div className="grid gap-2"><p>{message}</p>{onRetry && <div><button className="btn btn-sm" onClick={onRetry}>Try again</button></div>}</div></div>;
}
export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return <div className="card card-pad flex items-start gap-3 text-sm" style={{ borderColor: tone === "warn" ? "color-mix(in srgb, var(--warn) 45%, transparent)" : "var(--line)" }}>{tone === "warn" ? <CircleAlert size={18} className="shrink-0" style={{ color: "var(--warn)" }} /> : <CircleCheck size={18} className="shrink-0" style={{ color: "var(--blue-text)" }} />}<div className="t2">{children}</div></div>;
}
export const Progress = ({ pct, label }: { pct: number; label: string }) => <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></div></div>;
export const Skeleton = ({ h = 20, w = "100%" }: { h?: number; w?: string | number }) => <div className="skeleton" style={{ height: h, width: w }} aria-hidden />;

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then((data) => live && setState({ data, error: null, loading: false })).catch((e: Error) => live && setState({ data: null, error: e.message || "Something went wrong.", loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1), setData: (data: T) => setState({ data, error: null, loading: false }) };
}

/** The current time, refreshed every minute so countdowns stay true while a page is open. */
export function useNow(everyMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), everyMs); return () => clearInterval(t); }, [everyMs]);
  return now;
}
