import { useEffect, useId, useRef, useState } from "react";
import { findTerm, segmentText } from "../../lib/glossary";
import { useStudent } from "../../lib/student";

/** Text with glossary words marked. Tapping a word opens its plain definition in the current language. */
export function GlossaryText({ text, used }: { text: string; used?: Set<string> }) {
  const segs = segmentText(text, used);
  return <>{segs.map((s, i) => (s.termId ? <Term key={i} id={s.termId}>{s.text}</Term> : <span key={i}>{s.text}</span>))}</>;
}

export function Term({ id, children }: { id: string; children: string }) {
  const { lang } = useStudent();
  const g = findTerm(id);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const tip = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!g) return <>{children}</>;
  return (
    <span ref={ref} className="relative inline">
      <button type="button" aria-expanded={open} aria-controls={open ? tip : undefined} onClick={() => setOpen(o => !o)}
        className="cursor-help border-b border-dotted border-lime/70 text-inherit hover:text-lime focus-visible:text-lime">{children}</button>
      {open && (
        <span id={tip} role="tooltip" className="absolute left-0 top-full z-50 mt-2 block w-72 max-w-[80vw] rounded-xl border border-lime/30 bg-charcoal p-3 text-left text-xs leading-relaxed text-ink-2 shadow-2xl">
          <span className="mb-1 block font-medium text-lime">{g.term[lang]}</span>{g.def[lang]}
        </span>
      )}
    </span>
  );
}
