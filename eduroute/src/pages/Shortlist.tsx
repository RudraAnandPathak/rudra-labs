import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader } from "../components/ui";
import { useApplications, useCompare, useSaved } from "../hooks/useAppState";
import { downloadText } from "../lib/csv";
import { longDate, todayIso } from "../lib/format";
import { newApplication, STATUS_LABEL } from "../lib/planner";
import { buildShortlist, shortlistCsv } from "../lib/shortlist";

export default function Shortlist() {
  const { index } = useData(); const { saved, toggle } = useSaved(); const { apps, upsert } = useApplications(); const cmp = useCompare();
  const rows = buildShortlist(index, saved, apps); const today = todayIso();
  const startTracking = (id: string) => upsert(newApplication(index, id, "bachelors"));
  return (
    <>
      <PageHeader title="My university shortlist" lead="Saved on this device only. There is no account, and clearing your browser data removes it. Export it before you do." actions={<>
        <button type="button" className="btn btn-sm" disabled={!rows.length} onClick={() => downloadText("eduroute-shortlist.csv", shortlistCsv(rows, today))}><Download size={14} aria-hidden /> Export CSV</button>
        <button type="button" className="btn btn-sm" disabled={rows.length < 2} onClick={() => { rows.slice(0, 4).forEach((r) => { if (!cmp.has(r.id)) cmp.toggle(r.id); }); location.assign("/compare"); }}>Compare (up to 4)</button></>} />
      {!rows.length && <EmptyState title="Your shortlist is empty" action={<Link to="/featured" className="btn">Browse featured universities</Link>}>Add universities from the featured list or any university page.</EmptyState>}
      {rows.length > 4 && <Notice>The comparison holds four universities. The first four are sent to it.</Notice>}
      <ul className="space-y-4">
        {rows.map((r) => {
          const flag = index.featuredById.get(r.id)?.level === "flagship"; const to = flag ? `/${r.id}` : `/universities/${r.id}`;
          return (
            <li key={r.id} className="panel panel-pad">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-[1.15rem]"><Link to={to}>{r.name}</Link></h2><p className="text-sm text-muted">{r.location}</p></div>
                <button type="button" className="btn btn-sm" onClick={() => toggle(r.id)}>Remove</button>
              </div>
              <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                <div><dt className="font-medium">Application requirements</dt><dd className="text-muted">English: {r.english.join(", ") || "Information unavailable"}</dd>
                  <dd className="text-muted">Indian qualifications: {r.indiaFacts.length ? r.indiaFacts.map((f) => f.title).join("; ") : "Information unavailable"} <Link to={to}>(see profile)</Link></dd></div>
                <div><dt className="font-medium">Dates</dt>{r.deadlines.length ? <dd><ul>{r.deadlines.map((d) => <li key={d.label} className="text-muted">{d.label}: {d.dateIso ? longDate(d.dateIso) : d.dateText}{d.dateIso && d.dateIso < today ? " (passed)" : ""}</li>)}</ul></dd> : <dd className="text-muted">Information unavailable</dd>}</div>
                <div><dt className="font-medium">Scholarships recorded</dt>{r.scholarships.length ? <dd><ul>{r.scholarships.map((s) => <li key={s.id}><Link to={`/scholarships/${s.id}`}>{s.name}</Link></li>)}</ul></dd> : <dd className="text-muted">Information unavailable</dd>}</div>
                <div><dt className="font-medium">Application preparation</dt>
                  {r.prep ? <dd className="text-muted">{STATUS_LABEL[r.prep.status as keyof typeof STATUS_LABEL] ?? r.prep.status}: {r.prep.done} of {r.prep.total} checklist items done. <Link to="/planner">Open planner</Link></dd>
                    : <dd><button type="button" className="btn btn-sm mt-1" onClick={() => startTracking(r.id)}>Start tracking and make a checklist</button></dd>}</div>
              </dl>
            </li>
          );
        })}
      </ul>
    </>
  );
}
