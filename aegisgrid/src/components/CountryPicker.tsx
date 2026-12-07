import { useId, useMemo, useRef, useState } from "react";
import type { Country } from "../lib/shared/types";

interface Props {
  countries: Country[];
  value: string[];
  onChange: (isos: string[]) => void;
  max?: number;
  label?: string;
  single?: boolean;
  placeholder?: string;
}

/** Accessible multi-select country combobox (ARIA 1.2 combobox + listbox pattern). */
export default function CountryPicker({ countries, value, onChange, max = 8, label = "Countries", single = false, placeholder = "Search countries…" }: Props) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const byIso = useMemo(() => new Map(countries.map(c => [c.iso3, c])), [countries]);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = countries.filter(c => !value.includes(c.iso3) && (!t || c.name.toLowerCase().includes(t) || c.iso3.toLowerCase() === t || c.iso2.toLowerCase() === t));
    if (t) list.sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t)));
    return list.slice(0, 40);
  }, [q, countries, value]);
  const full = !single && value.length >= max;

  const add = (iso: string) => {
    onChange(single ? [iso] : [...value, iso].slice(0, max));
    setQ(""); setActive(0);
    if (single) { setOpen(false); input.current?.blur(); }
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-in`} className="label mb-1 block">{label}{!single && <span className="ml-1 normal-case tracking-normal text-fog">({value.length}/{max})</span>}</label>
      <div className="flex min-h-[40px] flex-wrap items-center gap-1.5 rounded-md border border-rule-2 bg-graphite px-2 py-1.5 focus-within:border-volt">
        {!single && value.map(iso => (
          <span key={iso} className="inline-flex items-center gap-1 rounded bg-volt/15 px-2 py-0.5 text-xs text-snow">
            {byIso.get(iso)?.name ?? iso}
            <button type="button" aria-label={`Remove ${byIso.get(iso)?.name ?? iso}`} className="text-fog hover:text-bad" onClick={() => onChange(value.filter(v => v !== iso))}>×</button>
          </span>
        ))}
        <input ref={input} id={`${id}-in`} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? `${id}-${matches[active].iso3}` : undefined}
          disabled={full} value={q} placeholder={full ? `Maximum ${max} selected` : single && value[0] ? byIso.get(value[0])?.name : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent text-sm text-snow placeholder:text-fog focus:outline-none"
          onChange={e => { setQ(e.target.value.slice(0, 60)); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, matches.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && open && matches[active]) { e.preventDefault(); add(matches[active].iso3); }
            else if (e.key === "Escape") setOpen(false);
            else if (e.key === "Backspace" && !q && value.length && !single) onChange(value.slice(0, -1));
          }} />
      </div>
      {open && !full && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute z-40 mt-1 max-h-72 w-full overflow-auto rounded-md border border-rule-2 bg-panel-2 py-1 shadow-2xl">
          {matches.length === 0 && <li className="px-3 py-2 text-sm text-fog">No matching country</li>}
          {matches.map((c, i) => (
            <li key={c.iso3} id={`${id}-${c.iso3}`} role="option" aria-selected={i === active}
              onMouseDown={e => { e.preventDefault(); add(c.iso3); }} onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between px-3 py-1.5 text-sm ${i === active ? "bg-volt/20 text-snow" : "text-steel"}`}>
              <span>{c.name}</span><span className="num text-[10px] text-fog">{c.iso3}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
