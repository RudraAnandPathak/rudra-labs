import { Bookmark, BookmarkCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, PageHeader } from "../components/ui";
import { useCompare, useSaved } from "../hooks/useAppState";

const LEVEL = { flagship: "Flagship profile", featured: "Featured: verified core" } as const;
export default function Featured() {
  const { index } = useData(); const { toggle, isSaved } = useSaved(); const cmp = useCompare();
  const list = [...(index.data.featured ?? [])].sort((a, b) => a.position - b.position);
  const regions = [...new Set(list.map((f) => f.region))];
  return (
    <>
      <PageHeader title="Featured universities" lead="A curated collection with deeper profiles. Flagship profiles are the most complete. Featured universities show a verified core: anything not published or not yet checked says Information unavailable. Other universities stay in the general directory." actions={<><Link to="/compare" className="btn btn-sm">Compare ({cmp.selected.length})</Link><Link to="/shortlist" className="btn btn-sm">My shortlist</Link></>} />
      {!list.length && <EmptyState title="No featured universities yet">The collection is empty in this data version.</EmptyState>}
      {regions.map((r) => (
        <section key={r} className="mb-8" aria-labelledby={`reg-${r}`}>
          <h2 id={`reg-${r}`} className="mb-3">{r}</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {list.filter((f) => f.region === r).map((f) => { const u = index.universityById.get(f.universityId); if (!u) return null; const flag = f.level === "flagship";
              return (
                <li key={f.universityId} className="panel panel-pad flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div><h3><Link to={flag ? `/${u.id}` : `/universities/${u.id}`}>{u.name}</Link></h3><p className="text-sm text-muted">{u.city}, {u.country}</p></div>
                    <span className="chip">{LEVEL[f.level]}</span>
                  </div>
                  {f.summary && <p className="text-sm">{f.summary}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <Link className="btn btn-sm" to={flag ? `/${u.id}` : `/universities/${u.id}`}>Open profile</Link>
                    <button type="button" className="btn btn-sm" aria-pressed={isSaved(u.id)} onClick={() => toggle(u.id)}>{isSaved(u.id) ? <BookmarkCheck size={14} aria-hidden /> : <Bookmark size={14} aria-hidden />} {isSaved(u.id) ? "In shortlist" : "Add to shortlist"}</button>
                    <button type="button" className="btn btn-sm" aria-pressed={cmp.has(u.id)} disabled={!cmp.has(u.id) && cmp.full} onClick={() => cmp.toggle(u.id)}>{cmp.has(u.id) ? "Remove from compare" : cmp.full ? "Compare is full (4)" : "Compare"}</button>
                  </div>
                </li>
              ); })}
          </ul>
        </section>
      ))}
    </>
  );
}
