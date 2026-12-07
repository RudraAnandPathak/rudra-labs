import { GraduationCap, Award, BookOpen, Search, History } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSearchHistory } from "../hooks/useAppState";
import { autocomplete, type SearchHit } from "../lib/search";
import { useData } from "./DataContext";

export function hitPath(h: SearchHit): string {
  return h.kind === "university" ? `/universities/${h.id}` : h.kind === "scholarship" ? `/scholarships/${h.id}` : `/universities/${h.universityId}`;
}
const ICON = { university: GraduationCap, program: BookOpen, scholarship: Award };
const KIND = { university: "University", program: "Programme", scholarship: "Scholarship" };

export function SearchBox({ placeholder = "Search universities, programmes, scholarships", autoFocus = false, size = "md" }: { placeholder?: string; autoFocus?: boolean; size?: "md" | "lg" }) {
  const { index } = useData(); const nav = useNavigate(); const { history, add, clear } = useSearchHistory();
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const [active, setActive] = useState(-1);
  const id = useId(); const box = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => (q.trim() ? autocomplete(index, q) : []), [index, q]);
  const showHistory = open && !q.trim() && history.length > 0;
  const count = q.trim() ? hits.length : history.length;
  useEffect(() => { const on = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", on); return () => document.removeEventListener("mousedown", on); }, []);
  const go = (h: SearchHit) => { add(q || h.title); setOpen(false); setQ(""); nav(hitPath(h)); };
  const submit = () => { if (!q.trim()) return; add(q); setOpen(false); nav(`/search?q=${encodeURIComponent(q.trim())}`); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(count - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    else if (e.key === "Escape") { setOpen(false); setActive(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (active >= 0 && q.trim() && hits[active]) go(hits[active]); else if (active >= 0 && !q.trim() && history[active]) { setQ(history[active]); setActive(-1); } else submit(); }
  };
  return (
    <div ref={box} className="relative w-full">
      <label htmlFor={id} className="sr-only">Search EduRoute</label>
      <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden />
      <input id={id} role="combobox" aria-expanded={open && count > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        className={`field pl-9 ${size === "lg" ? "min-h-[48px] text-base" : ""}`} placeholder={placeholder} value={q} autoFocus={autoFocus} autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {open && (q.trim() || showHistory) && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-30 mt-1 max-h-[22rem] w-full overflow-auto rounded-[6px] border border-line-2 bg-white shadow-[0_8px_24px_-12px_rgba(11,18,38,.35)]">
          {q.trim() && hits.length === 0 && <li className="px-3 py-3 text-sm text-muted" role="option" aria-selected="false">No universities, programmes or scholarships match “{q.trim()}”. Press Enter to search everything.</li>}
          {q.trim() && hits.map((h, i) => { const I = ICON[h.kind]; return (
            <li key={`${h.kind}${h.id}`} id={`${id}-o${i}`} role="option" aria-selected={active === i} className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${active === i ? "bg-blue-soft" : "hover:bg-[#f3f5fa]"}`} onMouseDown={(e) => { e.preventDefault(); go(h); }}>
              <I size={16} className="shrink-0 text-faint" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{h.title}</span><span className="block truncate text-xs text-muted">{KIND[h.kind]} · {h.subtitle}</span></span>
            </li>); })}
          {showHistory && (<>
            <li className="flex items-center justify-between px-3 pt-2 text-xs font-medium text-muted" role="presentation">Recent searches<button type="button" className="underline" onMouseDown={(e) => { e.preventDefault(); clear(); }}>Clear</button></li>
            {history.map((h, i) => <li key={h} id={`${id}-o${i}`} role="option" aria-selected={active === i} className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${active === i ? "bg-blue-soft" : "hover:bg-[#f3f5fa]"}`} onMouseDown={(e) => { e.preventDefault(); setQ(h); }}><History size={15} className="text-faint" aria-hidden />{h}</li>)}
          </>)}
        </ul>
      )}
    </div>
  );
}
