import { useId, useMemo, useState } from "react";
import type { CountryInfo } from "../lib/shared/types";

/** Accessible combobox for searching countries by name or ISO code. */
export default function CountrySearch({ countries, onSelect, placeholder = "Search a country…", className = "" }: {
  countries: CountryInfo[]; onSelect: (c: CountryInfo) => void; placeholder?: string; className?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const id = useId();
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return countries.filter(c => c.name.toLowerCase().includes(s) || c.iso3.toLowerCase() === s)
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(s)) - Number(!b.name.toLowerCase().startsWith(s)) || a.name.localeCompare(b.name)).slice(0, 8);
  }, [q, countries]);
  const choose = (c: CountryInfo) => { onSelect(c); setQ(""); setOpen(false); };
  return (
    <div className={`relative ${className}`}>
      <input role="combobox" aria-expanded={open && matches.length > 0} aria-controls={id} aria-autocomplete="list" aria-label="Search countries"
        className="field" placeholder={placeholder} value={q}
        onChange={e => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHi(h => Math.min(h + 1, matches.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setHi(h => Math.max(h - 1, 0)); }
          if (e.key === "Enter" && matches[hi]) choose(matches[hi]);
          if (e.key === "Escape") setOpen(false);
        }} />
      {open && q && (
        <ul id={id} role="listbox" className="absolute z-40 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-line bg-charcoal p-1 shadow-2xl">
          {matches.length === 0 && <li className="px-3 py-2 text-xs text-mute">No country matches “{q}”. Small territories may not be in the 1:110m boundary set.</li>}
          {matches.map((c, i) => (
            <li key={c.iso3} role="option" aria-selected={i === hi} onMouseDown={() => choose(c)} onMouseEnter={() => setHi(i)}
              className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm ${i === hi ? "bg-forest-2 text-ink" : "text-ink-2"}`}>
              <span>{c.name}</span><span className="font-mono text-[10px] text-mute">{c.iso3}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
