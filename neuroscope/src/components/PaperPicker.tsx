import { useEffect, useState } from "react";
import { useCorpus } from "../lib/CorpusContext";
import type { Card } from "../lib/shared/types";
import { authorLine } from "../lib/format";

/** Search-as-you-type picker over the index. Calls onPick with a card; never navigates. */
export function PaperPicker({ onPick, placeholder = "Search for a paper by title, topic, author or DOI", label = "Find a paper" }: { onPick: (c: Card) => void; placeholder?: string; label?: string }) {
  const corpus = useCorpus(); const [q, setQ] = useState(""); const [hits, setHits] = useState<Card[]>([]); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!corpus || q.trim().length < 3) { setHits([]); return; } let alive = true; setBusy(true);
    const t = setTimeout(() => { corpus.search({ q: q.trim(), mode: "hybrid", pageSize: 8 }).then(r => alive && setHits(r.hits.map(h => h.card))).finally(() => alive && setBusy(false)); }, 280);
    return () => { alive = false; clearTimeout(t); };
  }, [q, corpus]);
  return (
    <div className="relative">
      <label className="sr-only" htmlFor="picker">{label}</label>
      <input id="picker" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} maxLength={300} autoComplete="off" role="combobox" aria-expanded={hits.length > 0} aria-controls="picker-list" />
      {(hits.length > 0 || busy) && <ul id="picker-list" role="listbox" className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-line2 bg-panel shadow-2xl scroll-thin">
        {busy && !hits.length && <li className="p-3 text-xs text-mute">Searching…</li>}
        {hits.map(c => <li key={c.i} role="option" aria-selected={false}><button className="w-full px-3 py-2 text-left hover:bg-panel2" onClick={() => { onPick(c); setQ(""); setHits([]); }}>
          <div className="font-serif text-[15px] leading-snug text-bright">{c.t}</div><div className="text-xs text-mute">{authorLine(c.a, c.n, 2)} · {c.y}</div></button></li>)}
      </ul>}
    </div>
  );
}
