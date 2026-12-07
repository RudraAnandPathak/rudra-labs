import { Link, useParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov, SourceList } from "../components/ui";
import { UNAVAILABLE_TEXT } from "../lib/format-ntu";

export default function NtuProgramme() {
  const { id = "" } = useParams(); const { index } = useData();
  const p = (index.programsByUni.get("ntu") ?? []).find((x) => x.id === id); const d = p ? index.detailByProgram.get(p.id) : undefined;
  if (!p) return <EmptyState title="Programme not found" action={<Link className="btn" to="/ntu">Back to NTU</Link>}>This programme is not in the NTU records.</EmptyState>;
  const facts = (index.factsByUni.get("ntu") ?? []).filter((f) => f.programId === p.id);
  const mods = (d?.curriculum ?? []).reduce((n, b) => n + b.modules.length, 0);
  return (
    <>
      <PageHeader title={`${p.degree} in ${p.name}`} lead={d?.overview ?? UNAVAILABLE_TEXT} actions={<Link to="/ntu" className="btn btn-sm">NTU profile</Link>} />
      <dl className="panel panel-pad mb-4 grid gap-3 sm:grid-cols-2">
        <div><dt className="text-sm text-muted">Duration</dt><dd>{d?.duration ?? UNAVAILABLE_TEXT}</dd></div>
        <div><dt className="text-sm text-muted">Offered by</dt><dd>{d?.school ?? UNAVAILABLE_TEXT}</dd></div>
        <div className="sm:col-span-2"><dt className="text-sm text-muted">Entry</dt><dd>{d?.entrySummary ?? UNAVAILABLE_TEXT}</dd></div>
        <div className="sm:col-span-2"><dt className="text-sm text-muted">Careers named by NTU</dt><dd>{d?.careers?.join(", ") ?? UNAVAILABLE_TEXT}</dd></div>
      </dl>
      <section className="mb-4" aria-labelledby="cur-h">
        <h2 id="cur-h" className="mb-2">Curriculum</h2>
        {d?.curriculum ? <>
          <Notice>Published by NTU as curriculum PDFs for a given cohort, not as a module catalogue. {d.academicYear ? `Cohort and year: ${d.academicYear}. ` : ""}A blank title means EduRoute could not confirm the title for that code; it does not invent one. {mods} course entries are listed. Check NTU's course catalogue for descriptions and the current semester's offerings.</Notice>
          {d.curriculum.map((b) => (
            <div key={b.label} className="panel panel-pad mt-3">
              <h3>{b.label}</h3>
              {b.note && <p className="mt-1 text-sm text-muted">{b.note}</p>}
              {b.modules.length > 0 && (
                <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={`${b.label}, scrollable table`}><table className="w-full text-sm"><caption className="sr-only">{b.label}</caption>
                  <thead><tr className="text-left"><th scope="col">Code</th><th scope="col">Title</th><th scope="col">AU</th><th scope="col">Prerequisite</th><th scope="col">Role</th></tr></thead>
                  <tbody>{b.modules.map((m) => <tr key={`${b.label}-${m.code}`} className="border-t border-line"><td className="py-1 pr-2 font-medium">{m.code}</td><td className="pr-2">{m.title ?? UNAVAILABLE_TEXT}</td><td className="pr-2">{m.au ?? "–"}</td><td className="pr-2">{m.prerequisite ?? UNAVAILABLE_TEXT}</td><td>{m.kind ?? "–"}</td></tr>)}</tbody></table></div>
              )}
            </div>
          ))}
        </> : <p className="panel panel-pad text-sm">Information unavailable. NTU has not published a module list for this programme that EduRoute could read, and EduRoute will not guess one.</p>}
      </section>
      {facts.length > 0 && (
        <section className="panel panel-pad mb-4" aria-labelledby="pf-h"><h2 id="pf-h" className="mb-2">Programme facts</h2>
          <dl className="space-y-3">{facts.map((f) => { const s = index.sourceById.get(f.sourceId); return (
            <div key={f.id} className="rule-row"><dt className="flex flex-wrap items-center gap-2 font-medium">{f.title}{f.academicYear && <span className="chip chip-blue">{f.academicYear}</span>}{s && <Prov kind={f.description.startsWith("Information unavailable") ? "unavailable" : s.kind} />}</dt><dd className="mt-1 text-[.95rem]">{f.description}</dd>{s && <dd className="mt-1 text-xs text-muted"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · {s.verificationStatus.replace(/_/g, " ")}</dd>}</div>); })}</dl></section>
      )}
      <SourceList ids={[p.sourceId, d?.sourceId ?? "", ...facts.map((f) => f.sourceId), "ntu-dsai-curr-ay2025", "ntu-dsai-mpe"].filter((x) => index.sourceById.has(x))} />
    </>
  );
}
