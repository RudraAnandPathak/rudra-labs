import { Download } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { Notice, PageHeader } from "../components/ui";
import { csvTable, downloadText } from "../lib/csv";
import { longDate } from "../lib/format";
import { buildQualityReport } from "../lib/quality";

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return <div className="rounded-[8px] border border-line bg-white p-4"><dt className="text-sm text-muted">{label}</dt><dd className="mt-0.5"><span className="font-serif text-[1.7rem] leading-none text-ink">{value}</span>{hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}</dd></div>;
}
function Fold({ title, items, note }: { title: string; items: string[]; note?: string }) {
  return <details className="rule-row"><summary className="cursor-pointer text-[.95rem] font-medium">{title} <span className="font-normal text-muted">({items.length})</span></summary>{note && <p className="mt-1 text-xs text-muted">{note}</p>}{items.length ? <ul className="mt-2 columns-1 gap-6 text-sm sm:columns-2">{items.map((n) => <li key={n} className="break-inside-avoid">{n}</li>)}</ul> : <p className="mt-2 text-sm text-muted">None.</p>}</details>;
}
export default function DataQuality() {
  const { index } = useData(); const r = useMemo(() => buildQualityReport(index), [index]);
  const t = r.totals; const pct = (n: number) => `${Math.round((n / Math.max(1, t.universities)) * 100)}%`;
  const csv = () => downloadText("eduroute-data-quality.csv", csvTable([["Measure", "Value"], ...Object.entries(t), ["Verified sources", r.verification.verified], ["Partly verified sources", r.verification.partial], ["Awaiting verification", r.verification.awaiting], ["Universities without tuition", r.missing.tuition.length], ["Universities without requirements", r.missing.requirements.length], ["Expired dated deadlines", r.expired.deadlines.length + r.expired.scholarships.length], ["Broken source links", r.links.broken], ["Unchecked or blocked links", r.links.unchecked + r.links.blocked], [], ["Report date", r.generatedOn]]));
  return (
    <div className="space-y-6">
      <PageHeader title="Data quality" lead="A read-only view of what EduRoute holds, what is missing and how fresh it is. Gaps are shown as gaps, never filled in." actions={<button type="button" className="btn" onClick={csv}><Download size={14} />CSV</button>} />
      <section aria-labelledby="dq-t"><h2 id="dq-t" className="sr-only">Totals</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Universities" value={t.universities} hint={`in ${t.countries} countries`} /><Stat label="Programmes" value={t.programs} /><Stat label="Tuition records" value={t.tuition} /><Stat label="Admission requirements" value={t.requirements} /><Stat label="Scholarships" value={t.scholarships} /><Stat label="Deadlines" value={t.deadlines} /><Stat label="Sources" value={t.sources} hint={`${r.verification.officialSources} official, ${r.verification.referenceSources} reference`} /><Stat label="Newest check" value={r.newest ? longDate(r.newest) : "none"} hint={r.oldest ? `oldest ${longDate(r.oldest)}` : undefined} /></dl></section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel" aria-labelledby="dq-v"><div className="panel-pad border-b border-line"><h2 id="dq-v">Verification status of sources</h2></div>
          <table className="tbl"><caption className="sr-only">Sources by verification status</caption><tbody>
            <tr><th scope="row">Verified against the official page</th><td>{r.verification.verified}</td></tr><tr><th scope="row">Partly verified</th><td>{r.verification.partial}</td></tr><tr><th scope="row">Awaiting verification</th><td>{r.verification.awaiting}</td></tr><tr><th scope="row">Reference source only</th><td>{r.verification.referenceOnly}</td></tr></tbody></table>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Reference sources (Wikidata) supply base facts such as country and coordinates. They are not the institution's own page and are marked that way throughout the app.</p></section>
        <section className="panel" aria-labelledby="dq-l"><div className="panel-pad border-b border-line"><h2 id="dq-l">Source links</h2></div>
          <table className="tbl"><caption className="sr-only">Sources by link check result</caption><tbody>
            <tr><th scope="row">Reachable</th><td>{r.links.ok + r.links.redirected}</td></tr><tr><th scope="row">Blocked or not checkable from our server</th><td>{r.links.blocked}</td></tr><tr><th scope="row">Broken (404 or 410)</th><td>{r.links.broken}</td></tr><tr><th scope="row">Not checked yet</th><td>{r.links.unchecked}</td></tr></tbody></table>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">“Blocked” means the site refused an automated check; it does not mean the page is gone. Links are checked when the dataset is built, not live.</p></section>
      </div>
      <section className="panel" aria-labelledby="dq-f"><div className="panel-pad border-b border-line"><h2 id="dq-f">Freshness of verification</h2></div>
        <table className="tbl"><caption className="sr-only">Sources by how long ago they were checked</caption><tbody>{r.freshness.map((f) => <tr key={f.label}><th scope="row">{f.label}</th><td>{f.count}</td></tr>)}</tbody></table></section>
      <section className="panel" aria-labelledby="dq-m"><div className="panel-pad border-b border-line"><h2 id="dq-m">What is missing</h2></div>
        <Fold title="Universities with no tuition record" items={r.missing.tuition} note={`${pct(t.universities - r.missing.tuition.length)} of universities have at least one tuition record.`} />
        <Fold title="Universities with no admission requirement record" items={r.missing.requirements} note={`${pct(t.universities - r.missing.requirements.length)} have at least one.`} />
        <Fold title="Universities with no programme record" items={r.missing.programs} />
        <Fold title="Universities with no deadline record" items={r.missing.deadlines} />
        <Fold title="Universities with no fact from an official page" items={r.missing.officialFacts} note="These hold only base facts from a reference source." />
        <Fold title="Universities without coordinates (not drawn on the map)" items={r.missing.coordinates} /></section>
      <section className="panel" aria-labelledby="dq-e"><div className="panel-pad border-b border-line"><h2 id="dq-e">Expired and awaiting items</h2></div>
        <Fold title="Dated deadlines that have passed" items={[...r.expired.deadlines.map((x) => `${x.owner}: ${x.label} (${longDate(x.date)})`), ...r.expired.scholarships.map((x) => `${x.name} (${longDate(x.date)})`)]} note="Passed deadlines are kept for reference and flagged. Confirm the next intake on the official page." />
        <Fold title="Sources awaiting verification" items={r.awaiting.map((x) => `${x.organization}: ${x.title}`)} />
        <Fold title="Broken source links" items={r.links.broken_list.map((x) => `${x.title} — ${x.url}`)} /></section>
      <section className="panel overflow-x-auto" aria-labelledby="dq-c" tabIndex={0}><div className="panel-pad border-b border-line"><h2 id="dq-c">Coverage by country</h2></div>
        <table className="tbl min-w-[560px]"><caption className="sr-only">Records held per country</caption><thead><tr><th>Country</th><th>Universities</th><th>With programmes</th><th>With tuition</th><th>With requirements</th></tr></thead><tbody>{r.byCountry.map((c) => <tr key={c.code}><td><Link to={`/countries/${c.code}`}>{c.name}</Link></td><td>{c.universities}</td><td>{c.withPrograms}</td><td>{c.withTuition}</td><td>{c.withRequirements}</td></tr>)}</tbody></table></section>
      <Notice>Report built from the dataset in your browser on {longDate(r.generatedOn)}. There are no controls here to change data: records are changed only through the dataset build, with a source for every fact.</Notice>
    </div>
  );
}
