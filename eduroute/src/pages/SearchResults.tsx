import { Award, BookOpen, GraduationCap } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { hitPath, SearchBox } from "../components/SearchBox";
import { EmptyState, PageHeader } from "../components/ui";
import { globalSearch } from "../lib/search";

export default function SearchResults() {
  const { index } = useData(); const [sp] = useSearchParams(); const q = sp.get("q") ?? "";
  const hits = q ? globalSearch(index, q, 60) : [];
  const groups = [{ kind: "university", title: "Universities", icon: GraduationCap }, { kind: "program", title: "Programmes", icon: BookOpen }, { kind: "scholarship", title: "Scholarships", icon: Award }] as const;
  return (
    <div>
      <PageHeader title={q ? `Results for “${q}”` : "Search"} lead="Searches university names, places, programmes and scholarships." />
      <div className="mb-6 max-w-xl"><SearchBox autoFocus={!q} /></div>
      {!q ? <EmptyState title="Type to search">Try a university, a country, a subject such as “robotics”, or a scholarship name.</EmptyState> :
        hits.length === 0 ? <EmptyState title="No results" action={<Link className="btn" to="/universities">Browse all universities</Link>}>Nothing in EduRoute matches “{q}”. Check the spelling, or try a broader word such as a country or subject.</EmptyState> :
          <div className="space-y-6">{groups.map((g) => { const list = hits.filter((h) => h.kind === g.kind); if (!list.length) return null; return (
            <section key={g.kind} className="panel" aria-label={g.title}><div className="panel-pad flex items-center gap-2 border-b border-line"><g.icon size={18} aria-hidden /><h2 className="text-[1.15rem]">{g.title} <span className="text-sm text-muted">({list.length})</span></h2></div>
              <ul>{list.map((h) => <li key={h.kind + h.id}><Link className="rule-row block" to={hitPath(h)}><span className="block font-medium text-ink">{h.title}</span><span className="block text-sm text-muted">{h.subtitle}</span></Link></li>)}</ul></section>); })}</div>}
    </div>
  );
}
