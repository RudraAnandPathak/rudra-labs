import { SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { UniversityRow } from "../components/UniversityRow";
import { EmptyState, Notice, PageHeader, ProvLegend } from "../components/ui";
import { DEFAULT_UNI_FILTERS, filterUniversities, type UniFilters, type UniSort } from "../lib/search";
import { LEVEL_LABEL, LEVELS } from "../lib/types";

export default function Universities() {
  const { index } = useData(); const [sp] = useSearchParams();
  const [f, setF] = useState<UniFilters>(() => ({ ...DEFAULT_UNI_FILTERS, q: sp.get("q") ?? "", countries: sp.get("country") ? [sp.get("country")!] : [], subject: sp.get("subject") ?? "" }));
  const [showFilters, setShowFilters] = useState(false);
  const set = <K extends keyof UniFilters>(k: K, v: UniFilters[K]) => setF((p) => ({ ...p, [k]: v }));
  const rows = useMemo(() => filterUniversities(index, f), [index, f]);
  const currencies = useMemo(() => [...new Set(index.data.tuition.map((t) => t.currency))].sort(), [index]);
  const active = [f.countries.length > 0, !!f.type, !!f.level, !!f.subject, f.scholarshipOnly, f.maxTuition !== null].filter(Boolean).length;
  const reset = () => setF({ ...DEFAULT_UNI_FILTERS });
  return (
    <div>
      <PageHeader title="Universities" lead={`${index.data.universities.length} universities. Search by name, country, city, degree or subject. Filters only match facts that are on record; a university with no record for a filter is left out, not guessed.`} />
      <div className="panel mb-4">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[220px] flex-1"><label className="label" htmlFor="uq">Search</label><input id="uq" className="field" value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="Name, country, city, degree or subject" /></div>
          <div><label className="label" htmlFor="usort">Sort by</label>
            <div className="flex gap-1.5"><select id="usort" className="field w-auto" value={f.sort} onChange={(e) => set("sort", e.target.value as UniSort)}>
              <option value="name">Name</option><option value="country">Country</option><option value="established">Year established</option><option value="tuition">Tuition</option><option value="completeness">Record coverage</option></select>
              <button type="button" className="btn" onClick={() => set("dir", f.dir === "asc" ? "desc" : "asc")} aria-label={`Sort direction: ${f.dir === "asc" ? "ascending" : "descending"}. Press to reverse.`}>{f.dir === "asc" ? "A→Z" : "Z→A"}</button></div></div>
          <button type="button" className="btn" aria-expanded={showFilters} aria-controls="uni-filters" onClick={() => setShowFilters((s) => !s)}><SlidersHorizontal size={16} />Filters{active ? ` (${active})` : ""}</button>
        </div>
        {showFilters && (
          <div id="uni-filters" className="grid gap-4 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><label className="label" htmlFor="uc">Country</label>
              <select id="uc" className="field" multiple size={5} value={f.countries} onChange={(e) => set("countries", [...e.target.selectedOptions].map((o) => o.value))}>{index.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select><p className="hint">Hold Ctrl or Cmd to pick several.</p></div>
            <div className="space-y-3">
              <div><label className="label" htmlFor="ut">Public or private</label><select id="ut" className="field" value={f.type} onChange={(e) => set("type", e.target.value as UniFilters["type"])}><option value="">Any</option><option value="public">Public</option><option value="private">Private</option></select></div>
              <div><label className="label" htmlFor="ul">Degree level</label><select id="ul" className="field" value={f.level} onChange={(e) => set("level", e.target.value as UniFilters["level"])}><option value="">Any</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
            </div>
            <div className="space-y-3">
              <div><label className="label" htmlFor="us">Subject area</label><select id="us" className="field" value={f.subject} onChange={(e) => set("subject", e.target.value)}><option value="">Any</option>{index.data.meta.subjectAreas.map((s) => <option key={s}>{s}</option>)}</select><p className="hint">Derived by EduRoute from official programme names; only universities with programme records are matched.</p></div>
            </div>
            <div className="space-y-3">
              <div><label className="label" htmlFor="um">Highest yearly tuition</label>
                <div className="flex gap-1.5"><input id="um" className="field" inputMode="numeric" placeholder="No limit" value={f.maxTuition ?? ""} onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ""); set("maxTuition", v ? Number(v) : null); }} />
                  <select aria-label="Tuition currency" className="field w-24" value={f.currency} onChange={(e) => set("currency", e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></div>
                <p className="hint">International rates only. A semester counts as half a year. No currency conversion.</p></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.scholarshipOnly} onChange={(e) => set("scholarshipOnly", e.target.checked)} />Has a linked scholarship record</label>
              <button type="button" className="btn btn-sm" onClick={reset}><X size={14} />Clear filters</button>
            </div>
          </div>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted" aria-live="polite">{rows.length} of {index.data.universities.length} universities</p><ProvLegend /></div>
      {f.maxTuition !== null && <div className="mb-3"><Notice>Tuition filter: only universities with an international tuition record in {f.currency} can match. Others are hidden because their tuition is unavailable, not because it is high.</Notice></div>}
      {rows.length === 0 ? <EmptyState title="No universities match" action={<button className="btn" onClick={reset}>Clear filters</button>}>Nothing on record fits these filters. Many universities only have basic facts, so narrow filters such as tuition or subject can remove them.</EmptyState> :
        <ul className="panel">{rows.map((u) => <UniversityRow key={u.id} u={u} currency={f.currency} />)}</ul>}
    </div>
  );
}
