import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** True when the user asked for less motion, or when the environment cannot animate (tests, old browsers). */
export const reducedMotion = (): boolean => typeof window === 'undefined' || !('IntersectionObserver' in window) || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

/** Fades and lifts its children into view once, when scrolled to. Content is never hidden when motion is off. */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li' }) {
  const ref = useRef<HTMLElement | null>(null); const [on, setOn] = useState(reducedMotion);
  useEffect(() => {
    if (on || !ref.current) return; const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    io.observe(ref.current); return () => io.disconnect();
  }, [on]);
  const T = Tag as 'div';
  return <T ref={ref as never} className={`reveal ${on ? 'in' : ''} ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>{children}</T>;
}

/** Counts up to `value` once visible. The final text is always what assistive technology and tests see. */
export function CountUp({ value, format, duration = 1100 }: { value: number; format: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null); const [shown, setShown] = useState(value); const still = reducedMotion();
  useEffect(() => {
    if (still || !ref.current) { setShown(value); return; } let raf = 0, started = false; setShown(0);
    const run = () => { const t0 = performance.now(); const step = (t: number) => { const k = Math.min(1, (t - t0) / duration); setShown(value * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
    const io = new IntersectionObserver((es) => { if (!started && es.some((e) => e.isIntersecting)) { started = true; run(); io.disconnect(); } });
    io.observe(ref.current); return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration, still]);
  return <span ref={ref} className="num"><span aria-hidden="true">{format(shown)}</span><span className="sr-only">{format(value)}</span></span>;
}

/** Sets --mx/--my on the card under the pointer so `.lit` cards catch the light. One listener for the whole app. */
export function usePointerLight() {
  useEffect(() => {
    if (reducedMotion()) return;
    const on = (e: PointerEvent) => { const el = (e.target as HTMLElement | null)?.closest?.('.lit') as HTMLElement | null; if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`); };
    document.addEventListener('pointermove', on, { passive: true }); return () => document.removeEventListener('pointermove', on);
  }, []);
}

/** Loading placeholder that shows where content will appear. */
export function Skeleton({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return <div role="status" aria-label="Loading" className={`space-y-2 ${className}`}>{Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton h-4" style={{ width: `${92 - i * 14}%` }} />)}</div>;
}
