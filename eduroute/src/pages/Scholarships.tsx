import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useProfile } from "../hooks/useAppState";
import { profileIsEmpty } from "../lib/analyzer";
import { evaluateScholarship } from "../lib/match";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov } from "../components/ui";
import { allCountries } from "../lib/countries";
import { DEFAULT_SCHOLARSHIP_FILTERS, filterScholarships, type ScholarshipFilters } from "../lib/search";
import { CATEGORY_LABEL, LEVEL_LABEL, LEVELS, type ScholarshipCategory } from "../lib/types";

export function ScholarshipChips({ cats }: { cats: ScholarshipCategory[] }) { return <>{cats.map((c) => <span key={c} className={`chip ${c === "fully_funded" ? "chip-ok" : "chip-blue"}`}>{CATEGORY_LABEL[c]}</span>)}</>; }

export default function Scholarships() {
  const { index } = useData(); const { profile } = useProfile(); const hasProfile = !profileIsEmpty(profile); const [f, setF] = useState<ScholarshipFilters>(DEFAULT_SCHOLARSHIP_FILTERS);
  const set = <K extends keyof ScholarshipFilters>(k: K, v: ScholarshipFilters[K]) => setF((p) => ({ ...p, [k]: v }));
  const rows = useMemo(() => filterScholarships(index, f), [index, f]);
  const hostCountries = useMemo(() => [...new Set(index.data.scholarships.map((s) => s.hostCountryCode).filter(Boolean))] as string[], [index]);
  const names = useMemo(() => new Map(allCountries().map((c) => [c.code, c.name])), []);
  const unisWithSch = index.data.universities.filter((u) => (index.scholarshipsByUni.get(u.id) ?? []).length);
  const toggleCat = (c: ScholarshipCategory) => set("categories", f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c]);
  return (
    <div>
      <PageHeader title="Scholarship finder" lead={`${index.data.scholarships.length} scholarships with sources. EduRoute never says you qualify: it shows what the provider states and what is missing.`} />
      <div className="panel mb-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><label className="label" htmlFor="sq">Search</label><input id="sq" className="field" value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="Name, provider, university or eligibility wording" /></div>
          <div><label className="label" htmlFor="sl">Degree level</label><select id="sl" className="field" value={f.level} onChange={(e) => set("level", e.target.value as ScholarshipFilters["level"])}><option value="">Any</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
          <div><label className="label" htmlFor="sc">Study country</label><select id="sc" className="field" value={f.hostCountry} onChange={(e) => set("hostCountry", e.target.value)}><option value="">Any</option>{hostCountries.map((c) => <option key={c} value={c}>{names.get(c) ?? c}</option>)}</select></div>
          <div><label className="label" htmlFor="su">University</label><select id="su" className="field" value={f.universityId} onChange={(e) => set("universityId", e.target.value)}><option value="">Any</option>{unisWithSch.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          <div><label className="label" htmlFor="sn">Your nationality</label><select id="sn" className="field" value={f.nationality} onChange={(e) => set("nationality", e.target.value)}><option value="">Not specified</option>{allCountries().map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select><p className="hint">Only removes scholarships that explicitly exclude your nationality.</p></div>
          <div><label className="label" htmlFor="so">Sort by</label><select id="so" className="field" value={f.sort} onChange={(e) => set("sort", e.target.value as ScholarshipFilters["sort"])}><option value="name">Name</option><option value="provider">Provider</option><option value="deadline">Deadline</option></select></div>
          <div><label className="label" htmlFor="ss">Subject area</label><select id="ss" className="field" value={f.subject} onChange={(e) => set("subject", e.target.value)}><option value="">Any</option>{index.data.meta.subjectAreas.map((a) => <option key={a} value={a}>{a}</option>)}</select><p className="hint">Scholarships with no recorded subject restriction stay in the list.</p></div>
          <div className="flex flex-col justify-end gap-1.5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={f.openOnly} onChange={(e) => set("openOnly", e.target.checked)} />Hide past deadlines</label><label className="flex items-center gap-2"><input type="checkbox" checked={f.need} onChange={(e) => set("need", e.target.checked)} />Need-based</label><label className="flex items-center gap-2"><input type="checkbox" checked={f.merit} onChange={(e) => set("merit", e.target.checked)} />Merit-based</label></div>
        </div>
        <fieldset className="mt-4"><legend className="label">Type of funding</legend><div className="flex flex-wrap gap-2">{(Object.keys(CATEGORY_LABEL) as ScholarshipCategory[]).map((c) => <button key={c} type="button" aria-pressed={f.categories.includes(c)} onClick={() => toggleCat(c)} className={`min-h-[34px] rounded-[6px] border px-3 text-sm ${f.categories.includes(c) ? "border-navy bg-navy text-white" : "border-line-2 bg-white hover:bg-[#eef1f8]"}`}>{CATEGORY_LABEL[c]}</button>)}</div></fieldset>
      </div>
      <div className="mb-3"><Notice>Funding percentage and award amounts are shown only where the provider's page states them. Many entries say “Information unavailable” for amounts: that is a gap in verified data, not zero funding.</Notice></div>
      <p className="mb-3 text-sm text-muted" aria-live="polite">{rows.length} of {index.data.scholarships.length} scholarships</p>
      {rows.length === 0 ? <EmptyState title="No scholarships match" action={<button className="btn" onClick={() => setF(DEFAULT_SCHOLARSHIP_FILTERS)}>Clear filters</button>}>Try removing a filter. The dataset holds a small number of scholarships, so narrow combinations often return nothing.</EmptyState> :
        <ul className="panel">{rows.map((s) => { const src = index.sourceById.get(s.sourceId)!; return (
          <li key={s.id}><Link to={`/scholarships/${s.id}`} className="rule-row block">
            <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-serif text-[1.15rem] text-ink">{s.name}</span><span className="text-sm text-muted">{s.deadlineText ?? "Deadline unavailable"}</span></span>
            <span className="block text-sm text-muted">{s.provider}{s.hostCountryCode ? ` · study in ${names.get(s.hostCountryCode) ?? s.hostCountryCode}` : ""} · {s.levels.map((l) => LEVEL_LABEL[l]).join(", ") || "levels unavailable"}</span>
            {hasProfile && (() => { const ev = evaluateScholarship(profile, s).evaluated; const bad = ev.filter((x) => x.outcome === "not_met").length, unk = ev.filter((x) => x.outcome === "unknown").length, ok = ev.filter((x) => x.outcome === "met").length; return <span className="mt-1 block text-xs text-muted">Against your profile: {ok} met, {bad} not met, {unk} could not be checked.</span>; })()}
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5"><ScholarshipChips cats={s.categories} /><span className="chip"><Prov kind={src.kind} />{src.kind === "official" ? "official source" : "reference source"}</span></span>
          </Link></li>); })}</ul>}
    </div>
  );
}
