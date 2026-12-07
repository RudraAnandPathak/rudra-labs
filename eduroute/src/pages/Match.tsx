import { RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader } from "../components/ui";
import { useProfile } from "../hooks/useAppState";
import type { Profile } from "../lib/analyzer";
import { allCountries } from "../lib/countries";
import { MATCH_CAUTION, opportunityMatch, SUMMARY_LABEL, type Evaluated, type MatchItem, type Outcome } from "../lib/match";
import { LEVEL_LABEL, LEVELS } from "../lib/types";

const num = (v: string): number | null => { const n = parseFloat(v.replace(",", ".")); return v.trim() === "" || Number.isNaN(n) ? null : n; };
const OUT_LABEL: Record<Outcome, string> = { met: "Met", not_met: "Not met", unknown: "Could not be checked" };
const OUT_CLASS: Record<Outcome, string> = { met: "chip-ok", not_met: "chip-bad", unknown: "chip-warn" };
const SUM_CLASS: Record<MatchItem["summary"], string> = { all_checked_met: "chip-ok", some_not_met: "chip-bad", needs_information: "chip-warn" };

function Row({ e, src }: { e: Evaluated; src: (id: string) => { title: string; url: string; verifiedOn: string } | undefined }) {
  const s = e.sourceId ? src(e.sourceId) : undefined;
  return <li className="text-sm"><span className={`chip ${OUT_CLASS[e.outcome]} mr-2`}>{OUT_LABEL[e.outcome]}</span><span className="font-medium">{e.label}</span>
    <p className="mt-1 text-muted">{e.detail}{s && <> <a href={s.url} target="_blank" rel="noopener noreferrer">Source</a> <span className="text-faint">(verified {s.verifiedOn})</span></>}</p></li>;
}
function Card({ m, to, src }: { m: MatchItem; to: string; src: (id: string) => { title: string; url: string; verifiedOn: string } | undefined }) {
  return (
    <li className="rule-row">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><Link to={to} className="font-serif text-[1.1rem] text-ink">{m.name}</Link><span className={`chip ${SUM_CLASS[m.summary]}`}>{SUMMARY_LABEL[m.summary]}</span></div>
      <p className="text-sm text-muted">{m.subtitle}</p>
      <p className="mt-2 text-sm"><span className="font-medium">Why it appeared: </span>{m.why.join(" ")}</p>
      <details className="mt-2"><summary className="cursor-pointer text-sm font-medium text-blue-2">Requirements evaluated ({m.met.length} met, {m.notMet.length} not met, {m.unknown.length} unknown)</summary>
        <ul className="mt-2 space-y-3">{[...m.notMet, ...m.met, ...m.unknown].map((e, i) => <Row key={i} e={e} src={src} />)}</ul></details>
    </li>
  );
}

export default function Match() {
  const { index } = useData(); const { profile: p, setProfile, reset } = useProfile();
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile({ ...p, [k]: v });
  const countries = useMemo(allCountries, []); const [pick, setPick] = useState("");
  const result = useMemo(() => opportunityMatch(index, p), [index, p]);
  const src = (id: string) => index.sourceById.get(id);
  const currencies = useMemo(() => [...new Set(["EUR", "USD", "GBP", "CAD", "AUD", "CHF", "SGD", "JPY", "INR", ...index.data.tuition.map((t) => t.currency)])].sort(), [index]);
  const subjects = index.data.meta.subjectAreas;
  const empty = result.universities.length === 0 && result.scholarships.length === 0;
  return (
    <div>
      <PageHeader title="Opportunity Match" lead="Compare what you enter with the published requirements EduRoute holds. For every result you see why it appeared and which requirements were met, not met or could not be checked." actions={<button className="btn" onClick={reset}><RotateCcw size={15} />Clear profile</button>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.3fr)]">
        <form className="panel space-y-4 p-5 self-start" aria-label="Your details" onSubmit={(e) => e.preventDefault()}>
          <p className="text-xs text-muted">Saved only in this browser and shared with the profile analyzer. Nothing is sent anywhere.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="m-lvl">Degree you want</label><select id="m-lvl" className="field" value={p.targetLevel} onChange={(e) => set("targetLevel", e.target.value as Profile["targetLevel"])}><option value="">Not set</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
            <div><label className="label" htmlFor="m-subj">Intended subject</label><select id="m-subj" className="field" value={p.intendedSubject} onChange={(e) => set("intendedSubject", e.target.value)}><option value="">Not set</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="label" htmlFor="m-nat">Nationality</label><select id="m-nat" className="field" value={p.nationality} onChange={(e) => set("nationality", e.target.value)}><option value="">Not set</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
            <div><label className="label" htmlFor="m-lvl2">Current level</label><select id="m-lvl2" className="field" value={p.educationLevel} onChange={(e) => set("educationLevel", e.target.value as Profile["educationLevel"])}><option value="">Not set</option><option value="secondary">Secondary school</option><option value="bachelors">Bachelor's</option><option value="masters">Master's</option></select></div>
          </div>
          <fieldset><legend className="label">Yearly tuition budget</legend><div className="flex gap-2"><input aria-label="Budget amount" className="field" inputMode="decimal" placeholder="No limit" value={p.budgetAmount ?? ""} onChange={(e) => set("budgetAmount", num(e.target.value))} /><select aria-label="Budget currency" className="field w-28" value={p.budgetCurrency} onChange={(e) => set("budgetCurrency", e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></div><p className="hint">Compared with tuition recorded in the same currency only. EduRoute does not convert currencies.</p></fieldset>
          <fieldset><legend className="label">Preferred countries</legend>
            <div className="flex gap-2"><select aria-label="Add a preferred country" className="field" value={pick} onChange={(e) => { const v = e.target.value; setPick(""); if (v && !p.preferredCountries.includes(v) && p.preferredCountries.length < 20) set("preferredCountries", [...p.preferredCountries, v]); }}><option value="">Add a country…</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
            {p.preferredCountries.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{p.preferredCountries.map((c) => <li key={c}><button type="button" className="chip" onClick={() => set("preferredCountries", p.preferredCountries.filter((x) => x !== c))} aria-label={`Remove ${countries.find((x) => x.code === c)?.name ?? c}`}>{countries.find((x) => x.code === c)?.name ?? c} ✕</button></li>)}</ul>}</fieldset>
          <fieldset><legend className="label">English and admission tests</legend>
            <div className="grid grid-cols-2 gap-2">
              {([["ieltsOverall", "IELTS overall"], ["ieltsLowest", "IELTS lowest band"], ["toefl120", "TOEFL iBT (0–120)"], ["toefl6", "TOEFL iBT (1–6)"], ["pte", "PTE Academic"], ["duolingo", "Duolingo"], ["sat", "SAT"], ["act", "ACT"]] as const).map(([k, l]) => <div key={k}><label className="label" htmlFor={`m-${k}`}>{l}</label><input id={`m-${k}`} className="field" inputMode="decimal" value={p[k] ?? ""} onChange={(e) => set(k, num(e.target.value))} /></div>)}
            </div></fieldset>
          <div><label className="label" htmlFor="m-ex">Achievements (one per line)</label><textarea id="m-ex" className="field" rows={3} value={p.extracurriculars} onChange={(e) => set("extracurriculars", e.target.value)} /><p className="hint">Kept for your own reference. Published requirements do not score activities, so they do not change the results.</p></div>
          <p className="text-xs text-muted">Need more fields (grades, AP, research)? Use the <Link to="/analyzer">profile analyzer</Link>.</p>
        </form>
        <div className="space-y-5" aria-live="polite">
          <Notice tone="warn">{MATCH_CAUTION}</Notice>
          {empty ? <EmptyState title="Nothing comparable yet">Add a degree level, a nationality or an English-test score. EduRoute only lists results it can compare with a published requirement.</EmptyState> : <>
            <section className="panel" aria-labelledby="mu-h"><div className="panel-pad border-b border-line"><h2 id="mu-h">A. University matches</h2><p className="text-sm text-muted">Universities with published requirements that can be compared with your profile. {result.notComparable.universities} others have nothing comparable on record.</p></div>
              {result.universities.length ? <ul>{result.universities.map((m) => <Card key={m.id} m={m} to={`/universities/${m.id}`} src={src} />)}</ul> : <p className="p-5 text-sm text-muted">No university has comparable requirements for these entries.</p>}</section>
            <section className="panel" aria-labelledby="ms-h"><div className="panel-pad border-b border-line"><h2 id="ms-h">B. Scholarship opportunities</h2><p className="text-sm text-muted">Scholarships whose recorded eligibility does not rule you out. {result.excluded.length} were left out because a stated criterion is not met.</p></div>
              {result.scholarships.length ? <ul>{result.scholarships.map((m) => <Card key={m.id} m={m} to={`/scholarships/${m.id}`} src={src} />)}</ul> : <p className="p-5 text-sm text-muted">No scholarship matches these entries.</p>}
              {result.excluded.length > 0 && <details className="border-t border-line px-5 py-3"><summary className="cursor-pointer text-sm font-medium text-blue-2">Left out and why</summary><ul className="mt-2 space-y-1 text-sm text-muted">{result.excluded.map((x) => <li key={x.id}><Link to={`/scholarships/${x.id}`}>{x.name}</Link>: {x.reason}</li>)}</ul></details>}</section>
            <section className="panel" aria-labelledby="mm-h"><div className="panel-pad border-b border-line"><h2 id="mm-h">C. Missing requirements</h2><p className="text-sm text-muted">Information, qualifications and documents that would let EduRoute check more, or that results ask for.</p></div>
              {result.missing.length ? <ul>{(["qualification", "information", "document"] as const).map((cat) => { const rows = result.missing.filter((m) => m.category === cat); if (!rows.length) return null; return <li key={cat} className="rule-row"><h3 className="text-[1rem]">{cat === "qualification" ? "Requirements not met" : cat === "information" ? "Information to add" : "Documents providers list"}</h3><ul className="mt-2 space-y-2">{rows.map((m, i) => <li key={i} className="text-sm"><span className="font-medium">{m.label}</span><p className="text-muted">{m.why}{m.affects.length > 0 && <> Affects: {m.affects.join(", ")}.</>}</p></li>)}</ul></li>; })}</ul> : <p className="p-5 text-sm text-muted">Nothing is missing for the results above.</p>}</section>
          </>}
        </div>
      </div>
    </div>
  );
}
