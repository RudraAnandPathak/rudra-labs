import { BarChart3, Bookmark, BookmarkCheck, CalendarPlus, ExternalLink, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { ProfileFacts } from "../components/ProfileFacts";
import { EmptyState, Fact, Freshness, Notice, PageHeader, Prov, ProvLegend, SourceList } from "../components/ui";
import { useApplications, useCompare, useRecent, useSaved } from "../hooks/useAppState";
import { longDate, plural, tuitionRange } from "../lib/format";
import { newApplication } from "../lib/planner";
import { completeness } from "../lib/search";
import { LEVEL_LABEL, LEVELS, type Level } from "../lib/types";

export default function UniversityDetail() {
  const { id = "" } = useParams(); const { index } = useData(); const nav = useNavigate();
  const u = index.universityById.get(id); const { add } = useRecent(); const { toggle, isSaved } = useSaved(); const cmp = useCompare(); const { apps, upsert } = useApplications();
  const [level, setLevel] = useState<"" | Level>("");
  useEffect(() => { if (u) add(u.id); }, [u?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const data = useMemo(() => u ? {
    programs: index.programsByUni.get(u.id) ?? [], tuition: index.tuitionByUni.get(u.id) ?? [], reqs: index.requirementsByUni.get(u.id) ?? [],
    deadlines: index.deadlinesByUni.get(u.id) ?? [], schol: index.scholarshipsByUni.get(u.id) ?? [],
  } : null, [u, index]);
  if (!u || !data) return <><PageHeader title="University not found" /><EmptyState title="No university with that address" action={<Link className="btn" to="/universities">Browse universities</Link>}>It may have been removed or the link is mistyped.</EmptyState></>;
  const c = completeness(index, u); const base = index.sourceById.get(u.baseSourceId)!;
  const match = (l: string) => !level || l === "all" || l === level;
  const programs = data.programs.filter((p) => !level || p.level === level);
  const tracked = apps.some((a) => a.universityId === u.id);
  const officialPages = [...new Set([...data.programs, ...data.tuition, ...data.reqs, ...data.deadlines].map((r) => r.sourceId))].map((s) => index.sourceById.get(s)!).filter((s) => s.kind === "official");
  const allSrc = [u.baseSourceId, ...data.programs.map((p) => p.sourceId), ...data.tuition.map((p) => p.sourceId), ...data.reqs.map((p) => p.sourceId), ...data.deadlines.map((p) => p.sourceId), ...data.schol.map((p) => p.sourceId)];
  const addToPlanner = () => { upsert(newApplication(index, u.id, level || null)); nav("/planner"); };
  const SectionHead = ({ id: hid, title, count }: { id: string; title: string; count?: number }) => <div className="panel-pad flex items-baseline justify-between border-b border-line"><h2 id={hid}>{title}</h2>{count !== undefined && <span className="text-sm text-muted">{count}</span>}</div>;
  return (
    <article>
      <PageHeader title={u.name} lead={<span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden />{[u.city, u.country].filter(Boolean).join(", ")}</span>}
        actions={<>
          <button className="btn" aria-pressed={isSaved(u.id)} onClick={() => toggle(u.id)}>{isSaved(u.id) ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{isSaved(u.id) ? "Saved" : "Save"}</button>
          <button className="btn" aria-pressed={cmp.has(u.id)} disabled={!cmp.has(u.id) && cmp.full} onClick={() => cmp.toggle(u.id)}><BarChart3 size={16} />{cmp.has(u.id) ? "Remove from comparison" : "Compare"}</button>
          <button className="btn btn-primary" onClick={addToPlanner}><CalendarPlus size={16} />{tracked ? "Add another application" : "Add to planner"}</button></>} />
      <div className="mb-5 flex flex-wrap items-center gap-2 text-sm"><Freshness verifiedOn={base.verifiedOn} /><span className="chip">{c.score} of {c.max} record types on file</span>{c.missing.length > 0 && <span className="text-muted">Not on file: {c.missing.join(", ").toLowerCase()}.</span>}</div>
      <div className="space-y-6">
        <section className="panel" aria-labelledby="facts-h"><SectionHead id="facts-h" title="Key facts" />
          <dl className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2">
            <Fact label="Location" value={[u.city, u.country].filter(Boolean).join(", ")} sourceId={u.baseSourceId} />
            <Fact label="Established" value={u.established} sourceId={u.baseSourceId} />
            <Fact label="Public or private" value={u.type ? (u.type === "public" ? "Public" : "Private") : null} sourceId={u.baseSourceId} />
            <Fact label="Website" value={u.website ? <a href={u.website} target="_blank" rel="noopener noreferrer">{u.website.replace(/^https?:\/\//, "")}<ExternalLink size={12} className="ml-1 inline" aria-hidden /></a> : null} sourceId={u.baseSourceId} />
            <Fact label="Campus information" value={u.campus} wide />
            <Fact label="Coordinates" value={u.lat !== null && u.lng !== null ? `${u.lat.toFixed(3)}, ${u.lng.toFixed(3)}` : null} sourceId={u.baseSourceId} />
          </dl>
          <div className="border-t border-line px-5 py-3"><ProvLegend /></div>
        </section>
        <div className="flex items-center gap-3"><label htmlFor="lvl" className="text-sm font-medium">Show records for</label><select id="lvl" className="field w-auto" value={level} onChange={(e) => setLevel(e.target.value as "" | Level)}><option value="">All levels</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
        <section className="panel" aria-labelledby="tui-h"><SectionHead id="tui-h" title="Tuition and costs" count={data.tuition.filter((t) => match(t.level)).length} />
          {data.tuition.filter((t) => match(t.level)).length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> Information unavailable. No tuition figure for this university has been verified yet. Check the university's official fees page.</p> :
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tuition records"><table className="tbl"><caption className="sr-only">Tuition records</caption><thead><tr><th>What</th><th>Level</th><th>Applies to</th><th>Amount</th><th>Source</th></tr></thead><tbody>
              {data.tuition.filter((t) => match(t.level)).map((t) => { const s = index.sourceById.get(t.sourceId)!; return (<tr key={t.id}><td>{t.label}{t.note && <p className="mt-1 text-xs text-muted">{t.note}</p>}</td><td>{LEVEL_LABEL[t.level]}</td><td>{t.studentGroup}</td><td className="whitespace-nowrap font-medium">{tuitionRange(t)}</td><td><a href={s.url} target="_blank" rel="noopener noreferrer">{s.organization}</a><br /><span className="text-xs text-muted">{longDate(s.verifiedOn)}</span></td></tr>); })}</tbody></table></div>}
        </section>
        <section className="panel" aria-labelledby="req-h"><SectionHead id="req-h" title="Admission and English requirements" count={data.reqs.filter((r) => match(r.level)).length} />
          {data.reqs.filter((r) => match(r.level)).length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> Information unavailable. No admission or English-test requirements are on file for this university. Read the official admissions page.</p> :
            <ul>{data.reqs.filter((r) => match(r.level)).map((r) => { const s = index.sourceById.get(r.sourceId)!; return (<li key={r.id} className="rule-row"><div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{r.test ?? "Requirement"}</span><span className="chip">{LEVEL_LABEL[r.level]}</span>{r.minOverall !== null && <span className="chip chip-blue">minimum {r.minOverall}{r.minSection !== null ? `, ${r.minSection} per section` : ""}</span>}</div><p className="mt-1 text-sm text-muted">{r.detail}</p><p className="mt-1 text-xs"><Prov kind={s.kind} /> <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · verified {longDate(s.verifiedOn)}</p></li>); })}</ul>}
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Academic and subject requirements are not recorded here. Meeting a minimum never guarantees admission.</p>
        </section>
        <section className="panel" aria-labelledby="dl-h"><SectionHead id="dl-h" title="Deadlines" count={data.deadlines.filter((d) => match(d.level)).length} />
          {data.deadlines.filter((d) => match(d.level)).length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> Information unavailable. No deadlines are on file. Check the official admissions calendar.</p> :
            <ul>{data.deadlines.filter((d) => match(d.level)).map((d) => { const s = index.sourceById.get(d.sourceId)!; return (<li key={d.id} className="rule-row"><div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium">{d.label}</span><span className="font-medium">{d.dateIso ? longDate(d.dateIso) : d.dateText}</span></div><p className="text-sm text-muted">{LEVEL_LABEL[d.level]}{d.intake ? ` · ${d.intake}` : ""}{d.dateIso ? "" : " · recurring date, year not stated by the source"}</p>{d.note && <p className="mt-1 text-sm text-muted">{d.note}</p>}<p className="mt-1 text-xs"><Prov kind={s.kind} /> <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · verified {longDate(s.verifiedOn)}</p></li>); })}</ul>}
        </section>
        {(index.factsByUni.get(u.id) ?? []).length > 0 && <section className="panel" aria-labelledby="profile-h"><SectionHead id="profile-h" title="Researched profile" /><ProfileFacts universityId={u.id} /></section>}
        <section className="panel" aria-labelledby="prog-h"><SectionHead id="prog-h" title="Programmes" count={programs.length} />
          {programs.length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> Information unavailable. No programme list has been verified for this university{level ? ` at ${LEVEL_LABEL[level]} level` : ""}.</p> : (<>
            <ul className="grid gap-x-6 sm:grid-cols-2">{programs.map((p) => <li key={p.id} className="border-t border-line px-5 py-2 text-sm first:border-t-0 sm:[&:nth-child(2)]:border-t-0"><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{LEVEL_LABEL[p.level]}{p.degree ? ` · ${p.degree}` : ""}{p.subjectArea ? ` · ${p.subjectArea}` : ""}</span></li>)}</ul>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">Subject areas are derived by EduRoute from programme names. The list is what the source page showed on {longDate(programs[0] ? index.sourceById.get(programs[0].sourceId)!.verifiedOn : base.verifiedOn)} and may be incomplete.</p></>)}
        </section>
        <section className="panel" aria-labelledby="sch-h"><SectionHead id="sch-h" title="Scholarships" count={data.schol.length} />
          {data.schol.length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> No scholarship is linked to this university in EduRoute. That does not mean none exists. <Link to="/scholarships">Browse all scholarships</Link></p> :
            <ul>{data.schol.map((s) => <li key={s.id}><Link to={`/scholarships/${s.id}`} className="rule-row block"><span className="font-medium text-ink">{s.name}</span><span className="block text-sm text-muted">{s.provider} · {s.levels.map((l) => LEVEL_LABEL[l]).join(", ")}</span></Link></li>)}</ul>}
        </section>
        <section className="panel" aria-labelledby="off-h"><SectionHead id="off-h" title="Official links" />
          <ul>{u.website && <li className="rule-row"><a className="underline" href={u.website} target="_blank" rel="noopener noreferrer">University website<ExternalLink size={12} className="ml-1 inline" aria-hidden /></a></li>}
            {officialPages.map((s) => <li key={s.id} className="rule-row"><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<ExternalLink size={12} className="ml-1 inline" aria-hidden /></a><span className="ml-2 text-xs text-muted">{s.organization}</span></li>)}
            {officialPages.length === 0 && <li className="rule-row text-sm text-muted">No official admissions page has been verified for this university. Start from its website.</li>}</ul></section>
        <SourceList ids={allSrc} />
        <Notice>{plural(data.reqs.length + data.tuition.length + data.deadlines.length + data.programs.length, "record")} for this university. Dates and figures change; confirm on the official page before you apply.</Notice>
      </div>
    </article>
  );
}
