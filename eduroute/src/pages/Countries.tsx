import { Link, useParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov, SourceList } from "../components/ui";
import { tuitionRange } from "../lib/format";
import { LEVEL_LABEL, UNAVAILABLE } from "../lib/types";

export default function Countries() {
  const { code } = useParams(); const { index } = useData();
  if (!code) return (
    <div><PageHeader title="Country guides" lead="Each guide is built only from EduRoute's records for that country. Visa rules, work rights and living costs are not recorded, so the guides link to official sources instead." />
      <ul className="panel">{index.countries.map((c) => { const n = index.data.universities.filter((u) => u.countryCode === c.code).length; return <li key={c.code}><Link className="rule-row flex items-center justify-between" to={`/countries/${c.code}`}><span className="font-medium text-ink">{c.name}</span><span className="text-sm text-muted">{n} universit{n === 1 ? "y" : "ies"}</span></Link></li>; })}</ul></div>);
  const country = index.countries.find((c) => c.code === code);
  if (!country) return <><PageHeader title="Country not found" /><EmptyState title="No records for that country" action={<Link className="btn" to="/countries">All country guides</Link>} /></>;
  const unis = index.data.universities.filter((u) => u.countryCode === code); const ids = new Set(unis.map((u) => u.id));
  const tuition = index.data.tuition.filter((t) => ids.has(t.universityId) && !t.studentGroup.includes("statutory") && !t.appliesFrom);
  const eng = index.data.requirements.filter((r) => ids.has(r.universityId) && r.kind === "english_test");
  const sch = index.data.scholarships.filter((s) => s.hostCountryCode === code);
  const dl = index.data.deadlines.filter((d) => d.universityId && ids.has(d.universityId));
  const tests = [...new Set(eng.map((e) => e.test))];
  const srcIds = [...unis.map((u) => u.baseSourceId), ...tuition.map((t) => t.sourceId), ...eng.map((e) => e.sourceId), ...sch.map((s) => s.sourceId), ...dl.map((d) => d.sourceId)];
  return (
    <div>
      <PageHeader title={country.name} lead="Study destination guide built from EduRoute's records." actions={<Link className="btn" to={`/universities?country=${code}`}>Browse its universities</Link>} />
      <div className="space-y-6">
        <section className="panel"><div className="panel-pad border-b border-line"><h2>Universities on record ({unis.length})</h2></div><ul>{unis.map((u) => <li key={u.id}><Link className="rule-row block" to={`/universities/${u.id}`}><span className="font-medium text-ink">{u.name}</span><span className="block text-sm text-muted">{u.city}{u.established ? ` · est. ${u.established}` : ""}</span></Link></li>)}</ul></section>
        <section className="panel"><div className="panel-pad border-b border-line"><h2>Tuition for international students</h2></div>
          {tuition.length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> {UNAVAILABLE}. No tuition figures are on record for universities here.</p> : <table className="tbl"><thead><tr><th>University</th><th>Level</th><th>Amount</th></tr></thead><tbody>{tuition.map((t) => <tr key={t.id}><td>{index.universityById.get(t.universityId)!.name}</td><td>{LEVEL_LABEL[t.level]}</td><td>{tuitionRange(t)}</td></tr>)}</tbody></table>}</section>
        <section className="panel"><div className="panel-pad border-b border-line"><h2>English tests on record</h2></div>
          {tests.length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> {UNAVAILABLE}.</p> : <p className="panel-pad text-sm">{tests.join(", ")}. Minimum scores differ by university; open each record.</p>}</section>
        <section className="panel"><div className="panel-pad border-b border-line"><h2>Scholarships hosted here ({sch.length})</h2></div>
          {sch.length === 0 ? <p className="panel-pad text-sm text-muted"><Prov kind="unavailable" /> No scholarships for study in {country.name} are on record.</p> : <ul>{sch.map((s) => <li key={s.id}><Link className="rule-row block" to={`/scholarships/${s.id}`}><span className="font-medium text-ink">{s.name}</span><span className="block text-sm text-muted">{s.provider}</span></Link></li>)}</ul>}</section>
        <section className="panel panel-pad"><h2 className="mb-2">Visas, work rights and living costs</h2><p className="text-sm text-muted"><Prov kind="unavailable" /> {UNAVAILABLE}. EduRoute holds no verified figures for these. Rules change often: use the destination government's official immigration and student pages and each university's international office.</p></section>
        <SourceList ids={srcIds} /><Notice>{dl.length} dated or recurring deadline record{dl.length === 1 ? "" : "s"} exist for this country. They appear on each university page.</Notice>
      </div>
    </div>
  );
}
