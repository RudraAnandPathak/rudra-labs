import { BarChart3, Bookmark, BookmarkCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useCompare, useSaved } from "../hooks/useAppState";
import { completeness } from "../lib/search";
import { tuitionRange } from "../lib/format";
import type { University } from "../lib/types";
import { useData } from "./DataContext";
import { Prov } from "./ui";

export function UniversityRow({ u, currency = "EUR" }: { u: University; currency?: string }) {
  const { index } = useData(); const { toggle, isSaved } = useSaved(); const cmp = useCompare();
  const c = completeness(index, u); const saved = isSaved(u.id); const inCmp = cmp.has(u.id);
  const tuition = (index.tuitionByUni.get(u.id) ?? []).filter((t) => t.currency === currency && !t.studentGroup.includes("statutory") && !t.appliesFrom)[0];
  const n = (index.scholarshipsByUni.get(u.id) ?? []).length;
  return (
    <li className="rule-row flex flex-wrap items-start gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-64">
        <Link to={`/universities/${u.id}`} className="font-serif text-[1.15rem] font-medium text-ink no-underline hover:underline">{u.name}</Link>
        <p className="text-sm text-muted">{[u.city, u.country].filter(Boolean).join(", ")}{u.established ? ` · est. ${u.established}` : ""}{u.type ? ` · ${u.type === "public" ? "Public" : "Private"}` : ""}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="chip" title={`Records held: ${c.present.join(", ") || "none"}. Not held: ${c.missing.join(", ") || "none"}.`}><Prov kind={c.score > 1 ? "official" : "reference"} /> {c.score} of {c.max} record types</span>
          {tuition && <span className="chip chip-blue">{tuitionRange(tuition)}</span>}
          {n > 0 && <span className="chip chip-ok">{n} scholarship{n === 1 ? "" : "s"} linked</span>}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={`btn btn-sm ${saved ? "chip-blue" : ""}`} aria-pressed={saved} onClick={() => toggle(u.id)}>{saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}{saved ? "Saved" : "Save"}</button>
        <button type="button" className={`btn btn-sm ${inCmp ? "chip-blue" : ""}`} aria-pressed={inCmp} disabled={!inCmp && cmp.full} title={!inCmp && cmp.full ? "You can compare up to 4 universities" : undefined} onClick={() => cmp.toggle(u.id)}><BarChart3 size={15} />{inCmp ? "In comparison" : "Compare"}</button>
      </div>
    </li>
  );
}
