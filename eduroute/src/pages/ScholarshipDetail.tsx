import { ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Fact, Freshness, Notice, PageHeader, SourceList } from "../components/ui";
import { countryName } from "../lib/countries";
import { LEVEL_LABEL } from "../lib/types";
import { ScholarshipChips } from "./Scholarships";
import { useProfile, useTrackedScholarships } from "../hooks/useAppState";
import { profileIsEmpty } from "../lib/analyzer";
import { evaluateScholarship } from "../lib/match";

export default function ScholarshipDetail() {
  const { id = "" } = useParams(); const { index } = useData(); const { profile } = useProfile(); const track = useTrackedScholarships(); const s = index.scholarshipById.get(id);
  if (!s) return <><PageHeader title="Scholarship not found" /><EmptyState title="No scholarship with that address" action={<Link className="btn" to="/scholarships">Browse scholarships</Link>} /></>;
  const src = index.sourceById.get(s.sourceId)!; const uni = s.universityId ? index.universityById.get(s.universityId) : null;
  const fit = profileIsEmpty(profile) ? null : evaluateScholarship(profile, s);
  const gaps = [s.deadlineIso === null && "Deadline date", !s.documents && "Documents required", !s.minAcademic && "Academic requirement", s.eligibleNationalityCodes === null && s.nationalityRule === "unspecified" && "Eligible nationalities"].filter(Boolean) as string[];
  const funding = s.fundingType === "full" ? "Fully funded: covers tuition and a living allowance, as stated by the provider" : s.fundingType === "partial" ? "Partially funded" : null;
  return (
    <article>
      <PageHeader title={s.name} lead={s.provider} actions={<>{s.deadlineIso && <button type="button" className="btn" aria-pressed={track.isTracked(s.id)} onClick={() => track.toggle(s.id)}>{track.isTracked(s.id) ? "Stop tracking deadline" : "Track this deadline"}</button>}{s.link && <a className="btn btn-primary" href={s.link} target="_blank" rel="noopener noreferrer">Official page<ExternalLink size={14} /></a>}</>} />
      <p className="mb-5 flex flex-wrap items-center gap-2"><ScholarshipChips cats={s.categories} /><Freshness verifiedOn={src.verifiedOn} /></p>
      <div className="space-y-6">
        <section className="panel" aria-labelledby="f-h"><div className="panel-pad border-b border-line"><h2 id="f-h">Funding</h2></div>
          <dl className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2">
            <Fact label="Funding level" value={funding} sourceId={s.sourceId} wide />
            <Fact label="Funding percentage" value={s.fundingPercent !== null ? `${s.fundingPercent}%` : null} sourceId={s.sourceId} />
            <Fact label="Tuition coverage" value={s.tuitionCoverage} sourceId={s.sourceId} />
            <Fact label="Living allowance" value={s.livingAllowance} sourceId={s.sourceId} wide />
            <Fact label="Other benefits" value={s.otherBenefits} sourceId={s.sourceId} wide />
          </dl></section>
        <section className="panel" aria-labelledby="e-h"><div className="panel-pad border-b border-line"><h2 id="e-h">Eligibility</h2></div>
          <dl className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2">
            <Fact label="Study levels" value={s.levels.map((l) => LEVEL_LABEL[l]).join(", ") || null} sourceId={s.sourceId} />
            <Fact label="Eligible nationalities" value={s.nationalityRule === "any_except" ? `Any country except ${s.excludedNationalityCodes.map(countryName).join(", ")}` : s.eligibleNationalities} sourceId={s.sourceId} />
            <Fact label="Provider type" value={s.providerType ? s.providerType[0].toUpperCase() + s.providerType.slice(1) : null} sourceId={s.sourceId} />
            <Fact label="University" value={uni ? <Link to={`/universities/${uni.id}`}>{uni.name}</Link> : null} sourceId={s.sourceId} />
          </dl>
          <div className="border-t border-line p-5"><h3 className="mb-2 text-[1rem]">Stated criteria</h3>
            {s.eligibility.length ? <ul className="list-disc space-y-1.5 pl-5 text-[.94rem]">{s.eligibility.map((e, i) => <li key={i}>{e}</li>)}</ul> : <p className="text-sm text-muted">Information unavailable.</p>}
            <p className="mt-4 text-sm"><Link to="/tools/eligibility">Check the criteria EduRoute can test</Link> · <Link to="/analyzer">Profile analyzer</Link></p></div></section>
        <section className="panel" aria-labelledby="m-h"><div className="panel-pad border-b border-line"><h2 id="m-h">Why this scholarship matches your profile</h2></div>
          {fit ? (<div className="space-y-4 p-5 text-sm">
            {fit.evaluated.some((x) => x.outcome === "not_met") && <Notice tone="warn">At least one stated rule does not match your profile: {fit.evaluated.filter((x) => x.outcome === "not_met").map((x) => x.label).join(", ")}. Confirm with the provider.</Notice>}
            <div><h3 className="mb-1 text-[1rem]">Matches</h3>{fit.evaluated.some((x) => x.outcome === "met") ? <ul className="list-disc space-y-1 pl-5">{fit.evaluated.filter((x) => x.outcome === "met").map((x) => <li key={x.label}><b>{x.label}:</b> {x.detail}</li>)}</ul> : <p className="text-muted">Nothing could be confirmed as a match from the information on record.</p>}</div>
            <div><h3 className="mb-1 text-[1rem]">Requirements that could not be verified</h3>{fit.evaluated.some((x) => x.outcome === "unknown") || gaps.length ? <ul className="list-disc space-y-1 pl-5">{fit.evaluated.filter((x) => x.outcome === "unknown").map((x) => <li key={x.label}><b>{x.label}:</b> {x.detail}</li>)}{gaps.map((g) => <li key={g}><b>{g}:</b> not recorded. Check the provider's page.</li>)}</ul> : <p className="text-muted">None.</p>}</div>
            <p className="text-xs text-muted">This compares your saved profile with the stated criteria only. It does not say you qualify and does not guarantee funding.</p></div>)
          : <div className="p-5 text-sm text-muted"><p>Add your nationality, degree level and other details to see which stated criteria you meet and which could not be verified.</p><p className="mt-2"><Link className="btn" to="/match">Enter your profile</Link></p>{gaps.length > 0 && <p className="mt-3">Not recorded for this scholarship: {gaps.join(", ").toLowerCase()}.</p>}</div>}
        </section>
        <section className="panel" aria-labelledby="a-h"><div className="panel-pad border-b border-line"><h2 id="a-h">Applying</h2></div>
          <dl className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2">
            <Fact label="Deadline" value={s.deadlineText} sourceId={s.sourceId} wide />
            <Fact label="Documents required" value={s.documents?.join("; ") ?? null} sourceId={s.sourceId} wide />
            <Fact label="Official link" value={s.link ? <a href={s.link} target="_blank" rel="noopener noreferrer">{s.link}</a> : null} sourceId={s.sourceId} wide />
          </dl></section>
        {s.note && <Notice tone="warn">{s.note}</Notice>}
        <SourceList ids={[s.sourceId]} />
      </div>
    </article>
  );
}
