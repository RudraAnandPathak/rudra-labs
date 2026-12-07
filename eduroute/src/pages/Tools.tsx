import { useMemo, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { Copy, Plus } from "lucide-react";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov } from "../components/ui";
import { useApplications, useProfile } from "../hooks/useAppState";
import CostPlanner from "../components/CostPlanner";
import WorldMapView from "../components/WorldMap";
import { allCountries, countryName } from "../lib/countries";
import { checkEligibility, ELIGIBILITY_CAUTION, type EligibilityStatus } from "../lib/eligibility";
import { generateChecklist, newApplication } from "../lib/planner";
import { LEVEL_LABEL, LEVELS, type Level } from "../lib/types";
import NotFound from "./NotFound";

const TABS = [["map", "World map"], ["cost", "Cost calculator"], ["eligibility", "Eligibility checker"], ["checklist", "Document checklist"]] as const;

const WorldMap = WorldMapView;
function Cost() { return <CostPlanner />; }
// ------------------------------------------------------------------ eligibility
const ELIG_CLASS: Record<EligibilityStatus, string> = { meets_stated: "chip-ok", does_not_meet: "chip-bad", insufficient: "chip-warn" };
function Eligibility() {
  const { index } = useData(); const { profile } = useProfile();
  const [nat, setNat] = useState(profile.nationality); const [level, setLevel] = useState<"" | Level>(profile.targetLevel); const [inc, setInc] = useState<number | null>(profile.familyIncomeUsd);
  const res = useMemo(() => index.data.scholarships.map((s) => ({ s, r: checkEligibility(s, { nationality: nat, level, familyIncomeUsd: inc }, countryName) })), [index, nat, level, inc]);
  return (
    <div className="space-y-5">
      <div className="panel grid gap-4 p-5 sm:grid-cols-3"><div><label className="label" htmlFor="en">Nationality</label><select id="en" className="field" value={nat} onChange={(e) => setNat(e.target.value)}><option value="">Not specified</option>{allCountries().map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="el2">Degree you want</label><select id="el2" className="field" value={level} onChange={(e) => setLevel(e.target.value as Level | "")}><option value="">Not specified</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
        <div><label className="label" htmlFor="ei">Family income (USD per year, optional)</label><input id="ei" className="field" inputMode="numeric" value={inc ?? ""} onChange={(e) => setInc(e.target.value ? Number(e.target.value.replace(/\D/g, "")) : null)} /><p className="hint">Only informs need-based entries. It is never stored on a server.</p></div></div>
      <Notice tone="warn">{ELIGIBILITY_CAUTION}</Notice>
      <ul className="panel">{res.map(({ s, r }) => (<li key={s.id} className="rule-row"><div className="flex flex-wrap items-baseline justify-between gap-2"><Link to={`/scholarships/${s.id}`} className="font-serif text-[1.1rem] text-ink">{s.name}</Link><span className={`chip ${ELIG_CLASS[r.status]}`}>{r.label}</span></div>
        <ul className="mt-2 space-y-1 text-sm">{r.criteria.map((c) => <li key={c.criterion}><span className={`chip ${ELIG_CLASS[c.status]} mr-2`}>{c.criterion}</span><span className="text-muted">{c.detail}</span></li>)}</ul>
        {s.eligibility.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer text-blue-2">All stated criteria ({s.eligibility.length})</summary><ul className="mt-1 list-disc pl-5 text-muted">{s.eligibility.map((e, i) => <li key={i}>{e}</li>)}</ul></details>}</li>))}</ul>
    </div>
  );
}
// ------------------------------------------------------------------ checklist
function Checklist() {
  const { index } = useData(); const nav = useNavigate(); const { upsert } = useApplications();
  const [uid, setUid] = useState(""); const [level, setLevel] = useState<"" | Level>(""); const [copied, setCopied] = useState(false);
  const items = useMemo(() => (uid ? generateChecklist(index, uid, level || null) : []), [index, uid, level]);
  const copy = async () => { try { await navigator.clipboard.writeText(items.map((i) => `[ ] ${i.label}`).join("\n")); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };
  return (
    <div className="space-y-5">
      <div className="panel grid gap-4 p-5 sm:grid-cols-2"><div><label className="label" htmlFor="ku">University</label><select id="ku" className="field" value={uid} onChange={(e) => setUid(e.target.value)}><option value="">Choose a university</option>{index.data.universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
        <div><label className="label" htmlFor="kl">Degree level</label><select id="kl" className="field" value={level} onChange={(e) => setLevel(e.target.value as Level | "")}><option value="">Not set (bachelor's list)</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div></div>
      {!uid ? <EmptyState title="Choose a university">The checklist combines items found in that university's sourced records with a typical list you should confirm on its admissions page.</EmptyState> : (
        <section className="panel"><div className="panel-pad flex flex-wrap items-center justify-between gap-2 border-b border-line"><h2 className="text-[1.15rem]">{index.universityById.get(uid)!.name}</h2><div className="flex gap-2"><button className="btn btn-sm" onClick={copy}><Copy size={14} />{copied ? "Copied" : "Copy list"}</button><button className="btn btn-sm btn-primary" onClick={() => { upsert(newApplication(index, uid, level || null)); nav("/planner"); }}><Plus size={14} />Track in planner</button></div></div>
          <ul>{items.map((i) => <li key={i.id} className="rule-row flex items-start gap-2 !py-2.5 text-sm"><span aria-hidden className="mt-0.5 inline-block h-4 w-4 shrink-0 rounded border border-line-2" /><span className="flex-1">{i.label}</span>{i.kind === "recorded" ? <span className="chip chip-blue"><Prov kind="official" />from source</span> : <span className="chip">typical: confirm</span>}</li>)}</ul>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Items marked “typical” are common to most applications, not confirmed for this university. Always read its official requirements.</p></section>)}
    </div>
  );
}
export default function Tools() {
  const { tool = "" } = useParams(); if (!TABS.some((t) => t[0] === tool)) return <NotFound />;
  const lead = { map: "Where the universities in EduRoute are.", cost: "Build an itemised, sourced cost estimate. Each currency is totalled on its own.", eligibility: "See which scholarship criteria EduRoute can check against your details.", checklist: "A document checklist for one university, with sourced items marked." }[tool as (typeof TABS)[number][0]];
  return (
    <div><PageHeader title={TABS.find((t) => t[0] === tool)![1]} lead={lead} />
      <nav aria-label="Tools" className="mb-5 flex flex-wrap gap-1.5">{TABS.map(([k, l]) => <NavLink key={k} to={`/tools/${k}`} className={({ isActive }) => `btn btn-sm ${isActive ? "!border-navy !bg-navy !text-white" : ""}`}>{l}</NavLink>)}<NavLink to="/countries" className="btn btn-sm">Country guides</NavLink></nav>
      {tool === "map" && <WorldMap />}{tool === "cost" && <Cost />}{tool === "eligibility" && <Eligibility />}{tool === "checklist" && <Checklist />}
    </div>
  );
}
