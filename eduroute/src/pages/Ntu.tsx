import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { NtuIllustration, PhotoSlotCard } from "../components/NtuIllustration";
import { useData } from "../components/DataContext";
import { Notice, PageHeader, Prov, Segmented, SourceList } from "../components/ui";
import { estimate, ntuTuitionRows, rateStaleness } from "../lib/ntuCost";
import { longDate, money, UNAVAILABLE_TEXT } from "../lib/format-ntu";
import type { Fact as F, FactCategory } from "../lib/types";

const TABS = [
  { value: "overview", label: "Overview" }, { value: "admissions", label: "Admissions" }, { value: "programmes", label: "Programmes" },
  { value: "costs", label: "Costs" }, { value: "scholarships", label: "Scholarships" }, { value: "campus", label: "Campus and life" }, { value: "research", label: "Research" },
] as const;
type Tab = (typeof TABS)[number]["value"];
const GROUPS: Record<Tab, FactCategory[]> = {
  overview: ["history", "structure", "ranking", "accreditation", "partnerships", "contact"], admissions: ["admissions", "india", "english", "documents", "deadlines"], programmes: [], costs: ["fees", "financial_aid"],
  scholarships: ["scholarships"], campus: ["accommodation", "facilities", "transport", "healthcare", "student_life", "careers", "campus", "support"], research: ["research", "exchange"],
};
const TITLES: Partial<Record<FactCategory, string>> = { history: "History and leadership", structure: "Colleges and schools", accreditation: "Accreditation", partnerships: "Partnerships", facilities: "Libraries and facilities", transport: "Getting around", healthcare: "Health and insurance", exchange: "Exchange", ranking: "Rankings reported by NTU", contact: "Contact", admissions: "Admissions", india: "For applicants from India", english: "English tests", documents: "Documents", deadlines: "Dates", fees: "Fees", financial_aid: "Financial aid", scholarships: "Scholarships", accommodation: "Accommodation", student_life: "Student life", careers: "Outcomes", campus: "Campus", support: "Support", research: "Research" };

function FactList({ facts, year }: { facts: F[]; year?: string }) {
  const { index } = useData();
  const rows = facts.filter((f) => !year || !f.academicYear || f.academicYear === year || year === "all");
  if (!rows.length) return <p className="text-sm text-muted">{UNAVAILABLE_TEXT}</p>;
  return (
    <dl className="space-y-3">
      {rows.map((f) => { const s = index.sourceById.get(f.sourceId); const miss = f.description.startsWith("Information unavailable");
        return (
          <div key={f.id} className="rule-row">
            <dt className="flex flex-wrap items-center gap-2 font-medium">{f.title}{f.academicYear && <span className="chip chip-blue">{f.academicYear}</span>}{s && <Prov kind={miss ? "unavailable" : s.kind} />}</dt>
            <dd className="mt-1 text-[.95rem]">{f.description}</dd>
            {s && <dd className="mt-1 text-xs text-muted"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · read {longDate(f.accessedOn)} · {s.verificationStatus.replace(/_/g, " ")}</dd>}
          </div>
        ); })}
    </dl>
  );
}

export default function Ntu() {
  const { index } = useData(); const [tab, setTab] = useState<Tab>("overview"); const [year, setYear] = useState("all");
  const [group, setGroup] = useState(""); const [hallPerMonth, setHall] = useState(494); const [hallMonths, setMonths] = useState(10); const [years, setYears] = useState(4); const [housing, setHousing] = useState(true);
  const [food, setFood] = useState(0); const [transport, setTransport] = useState(0); const [insurance, setInsurance] = useState(0); const [other, setOther] = useState(0); const [pass, setPass] = useState(0); const [scen, setScen] = useState("none");
  const u = index.universityById.get("ntu"); const facts = index.factsByUni.get("ntu") ?? [];
  const tuition = useMemo(() => ntuTuitionRows(index.tuitionByUni.get("ntu") ?? []), [index]);
  const inr = (index.data.rates ?? []).find((r) => r.id === "fx-sgd-inr") ?? null;
  const progs = (index.programsByUni.get("ntu") ?? []);
  const years_ = [...new Set(facts.filter((f) => GROUPS.admissions.includes(f.category) && f.academicYear).map((f) => f.academicYear!))];
  const sel = tuition.find((t) => t.studentGroup === group) ?? tuition.find((t) => /Other international/.test(t.studentGroup)) ?? null;
  if (!u) return <Notice tone="warn">NTU is not in this data version.</Notice>;
  const SCEN: Record<string, { label: string; v: { tuitionCovered: boolean; allowancePerYear: number; oneOff: number } | null }> = {
    none: { label: "No scholarship", v: null },
    nanyang: { label: "Nanyang Global Scholarship, if awarded (tuition after the Tuition Grant, S$6,500 a year, S$2,000 computer allowance; hall allowance of up to S$2,000 not added)", v: { tuitionCovered: true, allowancePerYear: 6500, oneOff: 2000 } },
    stu: { label: "NTU Science and Technology Undergraduate Scholarship, if awarded (tuition, S$6,000 a year, S$1,750 computer allowance; six-year bond)", v: { tuitionCovered: true, allowancePerYear: 6000, oneOff: 1750 } },
  };
  const est = sel ? estimate({ tuitionPerYear: sel.amountMin ?? 0, hallPerMonth, hallMonths, includeHousing: housing, years, foodPerYear: food, transportPerYear: transport, insurancePerYear: insurance, otherPerYear: other, studentPassOnce: pass, scholarship: SCEN[scen].v }, inr?.rate ?? null) : null;
  const stale = inr ? rateStaleness(inr) : null;
  const byCat = (cats: FactCategory[]) => cats.map((c) => ({ c, rows: facts.filter((f) => f.category === c) })).filter((g) => g.rows.length);
  return (
    <>
      <PageHeader title="Nanyang Technological University" lead="Flagship profile. Facts come from NTU's own pages, shown with the page they were read from and the year they apply to. Anything NTU does not publish, or EduRoute has not read, says Information unavailable." actions={<Link to="/universities/ntu" className="btn btn-sm">General record</Link>} />
      <div className="mb-5"><Segmented label="NTU sections" value={tab} onChange={setTab} options={[...TABS]} /></div>
      {tab === "overview" && <div className="mb-6 grid gap-4 md:grid-cols-2"><NtuIllustration /><PhotoSlotCard slot={{ src: null, alt: "NTU campus", credit: null, licence: null, sourceUrl: null }} /></div>}
      {tab === "admissions" && years_.length > 0 && <div className="mb-4 flex items-center gap-3 text-sm"><span>Academic year</span><Segmented label="Academic year" value={year} onChange={setYear} options={[{ value: "all", label: "All" }, ...years_.map((y) => ({ value: y, label: y }))]} /><span className="text-muted">Facts with no stated year show in every view. Do not mix cycles.</span></div>}
      {tab === "programmes" && (
        <section className="space-y-3" aria-label="NTU programmes">
          {progs.map((p) => { const d = index.detailByProgram.get(p.id);
            return (
              <article key={p.id} className="panel panel-pad">
                <h3><Link to={`/ntu/programmes/${p.id}`}>{p.degree} in {p.name}</Link></h3>
                <p className="text-sm text-muted">{d?.duration ?? UNAVAILABLE_TEXT}{d?.school ? ` · ${d.school}` : ""}</p>
                {d?.overview && <p className="mt-2 text-sm">{d.overview}</p>}
                <p className="mt-2 text-sm"><strong>Entry:</strong> {d?.entrySummary ?? UNAVAILABLE_TEXT}</p>
                {d?.careers && <p className="mt-1 text-sm"><strong>Careers named by NTU:</strong> {d.careers.join(", ")}</p>}
                <p className="mt-1 text-sm"><strong>Published curriculum:</strong> {d?.curriculum ? <>{d.curriculum.reduce((n, b) => n + b.modules.length, 0)} course entries from NTU curriculum PDFs. <Link to={`/ntu/programmes/${p.id}`}>Open the full curriculum</Link>.</> : "Information unavailable. EduRoute has not read a module list for this programme and will not guess one."}</p>
                <p className="mt-2 text-xs text-muted">Source: <a href={index.sourceById.get(p.sourceId)?.url} target="_blank" rel="noopener noreferrer">{index.sourceById.get(p.sourceId)?.title}</a></p>
              </article>
            ); })}
        </section>
      )}
      {tab === "costs" && (
        <section className="mb-6 space-y-4" aria-label="Cost calculator">
          <div className="panel panel-pad">
            <h2>Tuition, AY2026/2027</h2>
            <table className="mt-2 w-full text-sm"><caption className="sr-only">NTU undergraduate tuition by student group</caption><thead><tr><th className="text-left">Student group</th><th className="text-right">Per year (SGD)</th><th className="text-right">In INR, approx.</th></tr></thead><tbody>
              {tuition.map((t) => <tr key={t.id}><td className="py-1">{t.studentGroup}</td><td className="text-right">{money(t.amountMin ?? 0, "SGD")}</td><td className="text-right">{inr ? `₹${Math.round((t.amountMin ?? 0) * inr.rate).toLocaleString("en-IN")}` : UNAVAILABLE_TEXT}</td></tr>)}
            </tbody></table>
            <p className="mt-2 text-xs text-muted">NTU's table does not label its period; EduRoute reads it as yearly. Check the source page before budgeting.</p>
          </div>
          <div className="panel panel-pad">
            <h2>Estimate your cost</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Student group<select className="field mt-1" value={sel?.studentGroup ?? ""} onChange={(e) => setGroup(e.target.value)}>{tuition.map((t) => <option key={t.id}>{t.studentGroup}</option>)}</select></label>
              <label className="text-sm">Years of study<input className="field mt-1" type="number" min={1} max={6} value={years} onChange={(e) => setYears(Number(e.target.value) || 1)} /></label>
              <label className="text-sm">Hall rent per month (SGD)<input className="field mt-1" type="number" min={0} value={hallPerMonth} onChange={(e) => setHall(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Months in hall per year (your assumption)<input className="field mt-1" type="number" min={0} max={12} value={hallMonths} onChange={(e) => setMonths(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Food per year (your assumption, SGD)<input className="field mt-1" type="number" min={0} value={food} onChange={(e) => setFood(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Transport per year (your assumption, SGD)<input className="field mt-1" type="number" min={0} value={transport} onChange={(e) => setTransport(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Insurance per year (your assumption, SGD)<input className="field mt-1" type="number" min={0} value={insurance} onChange={(e) => setInsurance(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Other costs per year (your assumption, SGD)<input className="field mt-1" type="number" min={0} value={other} onChange={(e) => setOther(Number(e.target.value) || 0)} /></label>
              <label className="text-sm">Student's Pass and arrival costs, one-off (your assumption, SGD)<input className="field mt-1" type="number" min={0} value={pass} onChange={(e) => setPass(Number(e.target.value) || 0)} /></label>
              <label className="text-sm sm:col-span-2">Scholarship scenario<select className="field mt-1" value={scen} onChange={(e) => setScen(e.target.value)}>{Object.entries(SCEN).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={housing} onChange={(e) => setHousing(e.target.checked)} /> Include hall housing</label>
            </div>
            {est && <div className="mt-4 text-sm" aria-live="polite"><p>Per year: <strong>{money(est.annualSgd, "SGD")}</strong>{est.annualInr !== null && <> (about ₹{est.annualInr.toLocaleString("en-IN")})</>}</p><p>Over {years} {years === 1 ? "year" : "years"}: <strong>{money(est.totalSgd, "SGD")}</strong>{est.totalInr !== null && <> (about ₹{est.totalInr.toLocaleString("en-IN")})</>}</p></div>}
            <p className="mt-3 text-xs text-muted">This is a planning estimate, not an official charge or a quote. Only the tuition rows come from NTU (AY2026/2027). Hall rent defaults to the AY2026/27 Hall 5 double room as an example. Food, transport, insurance, other costs and Student's Pass costs are your own assumptions: NTU's figures for these were not available to EduRoute, and miscellaneous fees and the application fee (S$25) are not included. Choosing a non-subsidised group shows the cost without the Tuition Grant; the Tuition Grant carries a 3-year service bond, which is separate from any scholarship bond. Scholarship scenarios are not guaranteed awards and are capped so the total never goes below zero.</p>
            {inr && <Notice tone={stale?.stale ? "warn" : "info"}>INR uses a reference rate of {inr.rate} INR per SGD, as of {longDate(inr.asOf)} ({inr.method}){stale?.stale ? `. This rate is ${stale.days} days old; check a current rate before you pay.` : "."} Banks and card networks use different rates and add fees.</Notice>}
          </div>
        </section>
      )}
      {byCat(GROUPS[tab]).map((g) => <section key={g.c} className="panel panel-pad mb-4"><h2 className="mb-2">{TITLES[g.c]}</h2><FactList facts={g.rows} year={tab === "admissions" ? year : undefined} /></section>)}
      {tab === "scholarships" && <p className="mb-4 text-sm"><Link to="/universities/ntu">See all NTU records, including scholarships</Link>. NTU lists 170 scholarships; EduRoute has read three.</p>}
      {tab === "campus" && <section className="panel panel-pad mb-4"><h2>Campus map</h2><p className="mt-1 text-sm text-muted">One reference point from Wikidata ({(index.placesByUni.get("ntu") ?? []).map((p) => `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`).join("; ")}). Individual buildings, halls and facilities are not mapped yet: Information unavailable.</p></section>}
      <SourceList ids={[...new Set(facts.map((f) => f.sourceId)), ...tuition.map((t) => t.sourceId), ...(inr ? [inr.sourceId] : [])]} />
    </>
  );
}
