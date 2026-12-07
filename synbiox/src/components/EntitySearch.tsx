"use client";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useApi, useDebounced } from "@/lib/hooks";
import { cx } from "./ui";

export interface Suggestion {
  key: string;
  title: string;
  subtitle?: string;
  href: string;
}

/** Debounced type-ahead search box that renders a keyboard-navigable suggestion list. */
export function EntitySearch<T>({
  path,
  params = {},
  placeholder,
  label,
  map,
  minLength = 2,
  initial = "",
  onSubmitQuery,
}: {
  path: string;
  params?: Record<string, string>;
  placeholder: string;
  label: string;
  map: (data: T) => Suggestion[];
  minLength?: number;
  initial?: string;
  onSubmitQuery?: (q: string) => void;
}) {
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(q.trim(), 350);
  const { data, loading, error } = useApi<T>(debounced.length >= minLength ? path : null, { q: debounced, ...params });
  const items = data ? map(data) : [];
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, []);
  useEffect(() => setActive(-1), [debounced]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && items[active]) window.location.href = items[active].href;
      else if (items[0]) window.location.href = items[0].href;
      else onSubmitQuery?.(q);
    } else if (e.key === "Escape") setOpen(false);
  }

  const listId = `${path.replace(/\W/g, "-")}-list`;
  return (
    <div ref={boxRef} className="relative">
      <label className="sr-only" htmlFor={`${listId}-input`}>
        {label}
      </label>
      <div className="relative">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={placeholder}
          className="w-full h-12 rounded-xl bg-navy/70 border border-line pl-10 pr-24 text-[15px] focus:border-cyan/70 outline-none"
          autoComplete="off"
        />
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted" aria-live="polite">
          {loading ? "Searching…" : debounced.length >= minLength && data ? `${items.length} matches` : ""}
        </span>
      </div>
      {open && debounced.length >= minLength && (items.length > 0 || error) && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-2 w-full max-h-96 overflow-y-auto scrollbar-thin rounded-xl border border-line bg-deep shadow-2xl p-1.5">
          {error && <li className="px-3 py-2 text-sm text-danger">{error.message}</li>}
          {items.map((it, i) => (
            <li key={it.key} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <a href={it.href} className={cx("block rounded-lg px-3 py-2.5", i === active ? "bg-cyan/10" : "hover:bg-white/5")} onMouseEnter={() => setActive(i)}>
                <span className="text-[14.5px] text-white">{it.title}</span>
                {it.subtitle && <span className="block text-xs text-muted mt-0.5 line-clamp-1">{it.subtitle}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
