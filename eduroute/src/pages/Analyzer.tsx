import { RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov } from "../components/ui";
import { useProfile } from "../hooks/useAppState";
import { assessUniversity, NO_GUARANTEE, profileIsEmpty, profileOverview, type CheckStatus, type Profile, type Verdict } from "../lib/analyzer";
import { allCountries } from "../lib/countries";
import { LEVEL_LABEL, LEVELS } from "../lib/types";

const num = (v: string): number | null => { const n = parseFloat(v.replace(",", ".")); return v.trim() === "" || Number.isNaN(n) ? null : n; };
function NumField({ id, label, value, onChange, hint, step = "any", min, max }: { id: string; label: string; value: number | null; onChange: (n: number | null) => void; hint?: string; step?: string; min?: number; max?: number }) {
  return <div><label className="label" htmlFor={id}>{label}</label><input id={id} className="field" type="number" inputMode="decimal" step={step} min={min} max={max} value={value ?? ""} onChange={(e) => onChange(num(e.target.value))} />{hint && <p className="hint">{hint}</p>}</div>;
}
const VERDICT_CLASS: Record<Verdict, string> = { meets_published: "chip-ok", does_not_meet: "chip-bad", insufficient_information: "chip-warn" };
const CHECK_CLASS: Record<CheckStatus, string> = { meets: "chip-ok", does_not_meet: "chip-bad", insufficient: "chip-warn" };
const CHECK_LABEL: Record<CheckStatus, string> = { meets: "Meets", does_not_meet: "Does not meet", insufficient: "Insufficient information" };

export default function Analyzer() {
  const { index } = useData(); const { profile: p, setProfile, reset } = useProfile();
  const [ran, setRan] = useState(false); const [focus, setFocus] = useState("");
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => { setProfile({ ...p, [k]: v }); setRan(false); };
  const countries = useMemo(allCountries, []);
  const overview = profileOverview(p);
  const results = useMemo(() => index.data.universities.map((u) => assessUniversity(index, p, u)).filter((a) => a.checks.length > 0), [index, p]);
  const shown = results.filter((a) => !focus || a.universityId === focus);
  const none = index.data.universities.length - results.length;
  return (
    <div>
      <PageHeader title="Profile analyzer" lead="Enter what you have. EduRoute checks it against the English-test and admission-test requirements it has on record and says what it cannot check. It gives no admission odds." actions={<button className="btn" onClick={() => { reset(); setRan(false); }}><RotateCcw size={15} />Clear profile</button>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <form className="panel space-y-6 p-5" onSubmit={(e) => { e.preventDefault(); setRan(true); }} aria-label="Your profile">
          <p className="text-xs text-muted">Saved only in this browser. Nothing is sent anywhere.</p>
          <fieldset className="space-y-3"><legend className="mb-1 font-serif text-lg">Education</legend>
            <div><label className="label" htmlFor="ec">Country of education</label><select id="ec" className="field" value={p.educationCountry} onChange={(e) => set("educationCountry", e.target.value)}><option value="">Choose a country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
            <div><label className="label" htmlFor="nat">Nationality</label><select id="nat" className="field" value={p.nationality} onChange={(e) => set("nationality", e.target.value)}><option value="">Choose a country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="el">Current level</label><select id="el" className="field" value={p.educationLevel} onChange={(e) => set("educationLevel", e.target.value as Profile["educationLevel"])}><option value="">Choose</option><option value="secondary">Secondary school</option><option value="bachelors">Bachelor's degree</option><option value="masters">Master's degree</option></select></div>
              <div><label className="label" htmlFor="tl">Degree you want to apply for</label><select id="tl" className="field" value={p.targetLevel} onChange={(e) => set("targetLevel", e.target.value as Profile["targetLevel"])}><option value="">Any</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="is">Intended subject area</label><select id="is" className="field" value={p.intendedSubject} onChange={(e) => set("intendedSubject", e.target.value)}><option value="">Not decided</option>{index.data.meta.subjectAreas.map((s) => <option key={s}>{s}</option>)}</select></div>
              <div><label className="label" htmlFor="isf">Or describe it</label><input id="isf" className="field" value={p.intendedSubjectFree} onChange={(e) => set("intendedSubjectFree", e.target.value)} placeholder="e.g. marine biology" /></div>
            </div>
            <div><span className="label">Results</span><div className="flex gap-4 text-sm"><label className="flex items-center gap-1.5"><input type="radio" name="rt" checked={p.resultsType === "gpa"} onChange={() => set("resultsType", "gpa")} />GPA</label><label className="flex items-center gap-1.5"><input type="radio" name="rt" checked={p.resultsType === "percentage"} onChange={() => set("resultsType", "percentage")} />Percentage</label></div></div>
            {p.resultsType === "gpa" && <div className="grid gap-3 sm:grid-cols-2"><NumField id="gpa" label="GPA" value={p.gpa} onChange={(n) => set("gpa", n)} min={0} /><NumField id="gpas" label="Out of (scale)" value={p.gpaScale} onChange={(n) => set("gpaScale", n)} min={1} hint="For example 4, 5, 10." /></div>}
            {p.resultsType === "percentage" && <NumField id="pct" label="Percentage" value={p.percentage} onChange={(n) => set("percentage", n)} min={0} max={100} />}
          </fieldset>
          <fieldset className="space-y-3"><legend className="mb-1 font-serif text-lg">English tests</legend>
            <div className="grid gap-3 sm:grid-cols-2"><NumField id="ie" label="IELTS Academic overall" value={p.ieltsOverall} onChange={(n) => set("ieltsOverall", n)} min={0} max={9} step="0.5" /><NumField id="iel" label="IELTS lowest band" value={p.ieltsLowest} onChange={(n) => set("ieltsLowest", n)} min={0} max={9} step="0.5" hint="Needed where a section minimum applies." /></div>
            <div className="grid gap-3 sm:grid-cols-2"><NumField id="t120" label="TOEFL iBT (0–120 scale)" value={p.toefl120} onChange={(n) => set("toefl120", n)} min={0} max={120} /><NumField id="t6" label="TOEFL iBT (new 1–6 scale)" value={p.toefl6} onChange={(n) => set("toefl6", n)} min={1} max={6} step="0.5" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><NumField id="pte" label="PTE Academic" value={p.pte} onChange={(n) => set("pte", n)} min={10} max={90} /><NumField id="duo" label="Duolingo English Test" value={p.duolingo} onChange={(n) => set("duolingo", n)} min={10} max={160} /></div>
          </fieldset>
          <fieldset className="space-y-3"><legend className="mb-1 font-serif text-lg">Admission tests</legend>
            <div className="grid gap-3 sm:grid-cols-3"><NumField id="sat" label="SAT total" value={p.sat} onChange={(n) => set("sat", n)} min={400} max={1600} /><NumField id="act" label="ACT composite" value={p.act} onChange={(n) => set("act", n)} min={1} max={36} /><NumField id="ap" label="AP exams taken" value={p.apCount} onChange={(n) => set("apCount", n)} min={0} step="1" /></div>
            <div><label className="label" htmlFor="apn">AP subjects and scores (optional)</label><input id="apn" className="field" value={p.apNotes} onChange={(e) => set("apNotes", e.target.value)} placeholder="e.g. Calculus BC 5, Physics C 4" /></div>
          </fieldset>
          <fieldset className="space-y-3"><legend className="mb-1 font-serif text-lg">Activities</legend>
            {([["extracurriculars", "Extracurricular activities", "One per line"], ["awards", "Awards and honours", "One per line"], ["research", "Research or projects", "One per line"]] as const).map(([k, l, h]) => <div key={k}><label className="label" htmlFor={k}>{l}</label><textarea id={k} className="field" value={p[k]} onChange={(e) => set(k, e.target.value)} /><p className="hint">{h}</p></div>)}
          </fieldset>
          <button className="btn btn-primary" type="submit">Check against published requirements</button>
        </form>
        <div className="space-y-5" aria-live="polite">
          <section className="panel" aria-labelledby="ov-h"><div className="panel-pad border-b border-line"><h2 id="ov-h">Competitive profile assessment</h2></div>
            <ul>{overview.strengths.map((s) => <li key={s.area} className="rule-row flex justify-between gap-3 !py-2.5 text-sm"><span className="flex items-center gap-2"><Prov kind={s.filled ? "official" : "unavailable"} />{s.area}</span><span className={s.filled ? "" : "text-faint"}>{s.summary}</span></li>)}</ul>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">{overview.note}</p></section>
          {profileIsEmpty(p) ? <EmptyState title="Fill in your profile">Add at least one English-test or SAT/ACT score, then run the check.</EmptyState> : !ran ? <EmptyState title="Ready to check">Press “Check against published requirements” to compare your profile with {results.length} universities that have requirements on record.</EmptyState> : (
            <section className="panel" aria-labelledby="res-h"><div className="panel-pad border-b border-line"><h2 id="res-h">Published requirement checks</h2>
              <div className="mt-2 max-w-xs"><label className="sr-only" htmlFor="fc">Show one university</label><select id="fc" className="field" value={focus} onChange={(e) => setFocus(e.target.value)}><option value="">All {results.length} universities with requirements</option>{results.map((a) => <option key={a.universityId} value={a.universityId}>{index.universityById.get(a.universityId)!.name}</option>)}</select></div></div>
              <ul>{shown.map((a) => { const u = index.universityById.get(a.universityId)!; return (
                <li key={a.universityId} className="rule-row"><div className="flex flex-wrap items-baseline justify-between gap-2"><Link to={`/universities/${u.id}`} className="font-serif text-[1.1rem] text-ink">{u.name}</Link><span className={`chip ${VERDICT_CLASS[a.verdict]}`}>{a.verdictLabel}</span></div>
                  <p className="mt-1 text-xs text-muted">{a.scope}</p>
                  <ul className="mt-2 space-y-2">{a.groups.map((g) => g.alternatives ? (
                    <li key={g.key} className="text-sm"><span className={`chip ${CHECK_CLASS[g.status]} mr-2`}>{CHECK_LABEL[g.status]}</span><span className="font-medium">{g.label}</span>
                      <p className="mt-0.5 text-muted">{g.status === "meets" ? "At least one accepted route is met, so this requirement is met." : g.status === "does_not_meet" ? "None of the accepted routes is met." : "Not every accepted route could be checked, so this stays unresolved."}</p>
                      <ul className="mt-1.5 space-y-1.5 border-l-2 border-line pl-3">{g.checks.map((c) => { const s = index.sourceById.get(c.sourceId)!; return <li key={c.requirementId}><span className={`chip ${CHECK_CLASS[c.status]} mr-2`}>{CHECK_LABEL[c.status]}</span><span className="font-medium">{c.label}</span><p className="mt-0.5 text-muted">{c.explanation} <a href={s.url} target="_blank" rel="noopener noreferrer">Source</a></p></li>; })}</ul></li>
                  ) : g.checks.map((c) => { const s = index.sourceById.get(c.sourceId)!; return <li key={c.requirementId} className="text-sm"><span className={`chip ${CHECK_CLASS[c.status]} mr-2`}>{CHECK_LABEL[c.status]}</span><span className="font-medium">{c.label}</span><p className="mt-0.5 text-muted">{c.explanation} <a href={s.url} target="_blank" rel="noopener noreferrer">Source</a></p></li>; }))}</ul>
                  <p className="mt-2 text-xs text-faint">Not recorded, so not checked: {a.notRecorded.join("; ").toLowerCase()}.</p></li>); })}</ul>
              <div className="border-t border-line px-5 py-3 text-sm text-muted"><p>{none} of {index.data.universities.length} universities have no requirements on record and are not listed. Their verdict is: insufficient information.</p></div></section>)}
          <Notice tone="warn">{NO_GUARANTEE}</Notice>
        </div>
      </div>
    </div>
  );
}
