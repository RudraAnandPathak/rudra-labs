import { useData } from "../components/DataContext";
import { Freshness, Notice, PageHeader, Prov, ProvLegend } from "../components/ui";
import { longDate } from "../lib/format";
import { completeness } from "../lib/search";
import { Link } from "react-router-dom";

export default function About() {
  const { index } = useData(); const m = index.data.meta; 
  const rows = index.data.universities.map((u) => ({ u, c: completeness(index, u) })).sort((a, b) => b.c.score - a.c.score || a.u.name.localeCompare(b.u.name));
  const official = index.data.sources.filter((s) => s.kind === "official"); const reference = index.data.sources.filter((s) => s.kind === "reference");
  return (
    <div className="space-y-6">
      <PageHeader title="About EduRoute and its data" lead="EduRoute is a research tool for international students, built by Rudra Labs. It is not an admissions service and does not predict outcomes." />
      <section className="panel panel-pad space-y-3"><h2>How the data is handled</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-[.95rem]">
          <li>Each fact is stored with the page it came from, the date it was checked and a confidence rating.</li>
          <li>Where nothing has been verified, EduRoute says “Information unavailable”. It never fills a gap with an estimate.</li>
          <li>EduRoute contains no rankings, no admission statistics and no acceptance probabilities.</li>
          <li>Subject areas are derived by EduRoute from official programme names and are labelled as derived.</li>
        </ul><ProvLegend />
        <p className="flex flex-wrap items-center gap-2 text-sm">Newest verification: <Freshness verifiedOn={m.dataVerifiedOn} /> Oldest: <Freshness verifiedOn={m.oldestVerification} /></p></section>
      <section className="panel panel-pad space-y-2"><h2>Coverage is uneven</h2>
        <p className="text-[.95rem] text-muted">{official.length} official pages and {reference.length} reference records back this dataset. Many university sites block automated reading or render their content with scripts, so those universities carry only reference facts (location, year founded, website). The table shows exactly what each university has.</p></section>
      <section className="panel overflow-x-auto" aria-label="Coverage by university" tabIndex={0}><table className="tbl min-w-[620px]"><caption className="sr-only">Record types held per university</caption>
        <thead><tr><th>University</th><th>Record types</th><th>On file</th><th>Not on file</th></tr></thead>
        <tbody>{rows.map(({ u, c }) => <tr key={u.id}><td className="font-medium">{u.name}</td><td className="whitespace-nowrap">{c.score} of {c.max}</td><td className="text-sm">{c.present.join(", ") || "none"}</td><td className="text-sm text-muted">{c.missing.join(", ") || "none"}</td></tr>)}</tbody></table></section>
      <section className="panel"><div className="panel-pad border-b border-line"><h2>Official sources ({official.length})</h2></div><ul>{official.map((s) => <li key={s.id} className="rule-row text-sm"><Prov kind="official" /> <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.organization}: {s.title}</a> <span className="text-muted">· verified {longDate(s.verifiedOn)}</span></li>)}</ul></section>
      <section className="panel panel-pad space-y-2"><h2>Privacy</h2>
        <p className="text-[.95rem]">There are no accounts. Your profile, saved universities, planner and conversations stay in this browser. The only thing that leaves it is a question you send to the AI counselor, together with the records matched to it, which go to Google Gemini when the deployment has a key set. Do not type personal or sensitive details into the counselor.</p>
        <p className="text-[.95rem]"><Link to="/privacy">Read the full privacy notice and delete all local data</Link>.</p></section>
      <Notice>EduRoute {m.version}. Figures change. Confirm anything that matters on the university or provider's official page before you apply or pay.</Notice>
    </div>
  );
}
