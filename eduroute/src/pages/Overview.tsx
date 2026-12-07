import { ArrowRight, Award, GraduationCap, MessagesSquare, ScanSearch } from "lucide-react";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { SearchBox } from "../components/SearchBox";
import { EmptyState, Freshness, LinkRow, ProvLegend } from "../components/ui";
import { useApplications, useProfile, useRecent, useSaved } from "../hooks/useAppState";
import { profileIsEmpty, profileOverview } from "../lib/analyzer";
import { daysBetween, longDate, plural, relativeDays, todayIso } from "../lib/format";
import { buildTimeline, nextSteps, progress, STATUS_LABEL, STATUSES } from "../lib/planner";

export default function Overview() {
  const { index } = useData(); const { recent } = useRecent(); const { saved } = useSaved(); const { apps } = useApplications(); const { profile } = useProfile();
  const today = todayIso(); const m = index.data.meta;
  const recentUnis = recent.map((id) => index.universityById.get(id)).filter(Boolean);
  const savedUnis = saved.map((id) => index.universityById.get(id)).filter(Boolean);
  const events = buildTimeline(index, apps, today);
  const recordDeadlines = [
    ...index.data.deadlines.filter((d) => d.dateIso && d.dateIso >= today).map((d) => ({ date: d.dateIso!, title: d.label, sub: index.universityById.get(d.universityId ?? "")?.name ?? "", to: d.universityId ? `/universities/${d.universityId}` : "/universities" })),
    ...index.data.scholarships.filter((s) => s.deadlineIso && s.deadlineIso >= today).map((s) => ({ date: s.deadlineIso!, title: `${s.name} deadline`, sub: s.provider, to: `/scholarships/${s.id}` })),
  ];
  const mine = events.filter((e) => !e.overdue && e.kind !== "record").map((e) => ({ date: e.date, title: e.title, sub: e.subtitle, to: "/planner" }));
  const upcoming = [...mine, ...recordDeadlines].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const next = nextSteps(index, apps, today);
  const overview = profileOverview(profile);
  const counts = STATUSES.map((s) => ({ s, n: apps.filter((a) => a.status === s).length })).filter((x) => x.n);
  const prog = apps.map(progress).reduce((a, p) => ({ done: a.done + p.done, total: a.total + p.total }), { done: 0, total: 0 });
  return (
    <div>
      <header className="hero mb-6">
        <svg className="hero-route max-sm:hidden" viewBox="0 0 460 150" fill="none" aria-hidden>
          <path className="line" d="M8 128 L112 62 L186 104 L300 24 L392 78 L446 40" stroke="#2d5be3" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {[[8, 128], [112, 62], [186, 104], [300, 24], [392, 78]].map(([x, y], i) => <circle key={i} className="node" cx={x} cy={y} r="5" fill="#fff" stroke="#2d5be3" strokeWidth="2.6" style={{ animationDelay: `${0.25 + i * 0.3}s` }} />)}
          <circle className="node" cx="446" cy="40" r="8" fill="#6a4ce0" style={{ animationDelay: "1.6s" }} />
        </svg>
        <div className="relative max-w-[34rem]">
          <h1>Plan your route to a university abroad</h1>
          <p className="mt-3 max-w-[46ch] text-[1.02rem] text-muted">Every figure in EduRoute names its source and the date it was checked. Where a fact has not been verified, it says “Information unavailable” instead of guessing.</p>
          <div className="mt-5 max-w-[520px]"><SearchBox size="lg" placeholder="Try “Delft”, “IELTS”, “Gates” or “engineering”" /></div>
        </div>
      </header>
      <nav aria-label="Ways to start" className="panel ways mb-6">
        <Link to="/universities" className="way"><GraduationCap size={20} className="mt-0.5 shrink-0 text-blue" aria-hidden /><span><b>Browse universities</b><span className="d">{m.counts.universities} universities with sourced tuition, tests and deadlines.</span></span></Link>
        <Link to="/scholarships" className="way"><Award size={20} className="mt-0.5 shrink-0 text-blue" aria-hidden /><span><b>Find scholarships</b><span className="d">Filter by level, funding and subject, and see why one matches.</span></span></Link>
        <Link to="/analyzer" className="way"><ScanSearch size={20} className="mt-0.5 shrink-0 text-blue" aria-hidden /><span><b>Check your profile</b><span className="d">Compare your results with published requirements.</span></span></Link>
        <Link to="/counselor" className="way"><MessagesSquare size={20} className="mt-0.5 shrink-0 text-violet" aria-hidden /><span><b>Ask the AI counselor</b><span className="d">Ask anything. Answers from records are cited; the rest is labelled.</span></span></Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <section className="panel" aria-labelledby="next-h">
            <div className="panel-pad border-b border-line"><h2 id="next-h">Next steps</h2></div>
            {next.length === 0 ? <p className="panel-pad text-sm text-muted">Nothing is waiting on you.</p> : <ul>{next.map((n, i) => <li key={i}><LinkRow to={n.href} title={n.text} right={<ArrowRight size={16} className="text-faint" aria-hidden />} /></li>)}</ul>}
          </section>
          <section className="panel" aria-labelledby="dl-h">
            <div className="panel-pad flex items-baseline justify-between border-b border-line"><h2 id="dl-h">Upcoming deadlines</h2><span className="text-xs text-muted">Dated records only</span></div>
            {upcoming.length === 0 ? <div className="panel-pad text-sm text-muted">No dated deadlines are coming up in the records. Some universities publish recurring dates without a year; those appear on each university page.</div> :
              <ul>{upcoming.map((d, i) => <li key={i}><LinkRow to={d.to} title={d.title} sub={d.sub} right={<span className="text-right text-sm"><span className="block whitespace-nowrap font-medium">{longDate(d.date)}</span><span className="text-xs text-muted">{relativeDays(daysBetween(today, d.date))}</span></span>} /></li>)}</ul>}
          </section>
          <section className="panel" aria-labelledby="prog-h">
            <div className="panel-pad border-b border-line"><h2 id="prog-h">Application progress</h2></div>
            {apps.length === 0 ? <div className="panel-pad"><p className="text-sm text-muted">You are not tracking any applications yet.</p><Link to="/planner" className="btn btn-primary mt-3">Open the planner</Link></div> : (
              <div className="panel-pad">
                <p className="text-sm">{plural(apps.length, "application")} tracked. {prog.total ? `${prog.done} of ${prog.total} checklist, test, recommendation and fee items done.` : ""}</p>
                {prog.total > 0 && <div className="mt-2 h-2 overflow-hidden rounded bg-line" role="progressbar" aria-valuenow={prog.done} aria-valuemin={0} aria-valuemax={prog.total} aria-label="Checklist progress"><div className="h-full bg-blue" style={{ width: `${(prog.done / prog.total) * 100}%` }} /></div>}
                <p className="mt-3 flex flex-wrap gap-1.5">{counts.map((c) => <span key={c.s} className="chip chip-blue">{STATUS_LABEL[c.s]} · {c.n}</span>)}</p>
              </div>)}
          </section>
        </div>
        <div className="space-y-6">
          <section className="panel" aria-labelledby="rec-h">
            <div className="panel-pad border-b border-line"><h2 id="rec-h">Recently viewed</h2></div>
            {recentUnis.length === 0 ? <p className="panel-pad text-sm text-muted">Universities you open will appear here.</p> : <ul>{recentUnis.slice(0, 5).map((u) => <li key={u!.id}><LinkRow to={`/universities/${u!.id}`} title={u!.name} sub={u!.country} /></li>)}</ul>}
          </section>
          <section className="panel" aria-labelledby="sav-h">
            <div className="panel-pad border-b border-line"><h2 id="sav-h">Saved universities</h2></div>
            {savedUnis.length === 0 ? <p className="panel-pad text-sm text-muted">Use Save on a university to keep a shortlist.</p> : <ul>{savedUnis.slice(0, 6).map((u) => <li key={u!.id}><LinkRow to={`/universities/${u!.id}`} title={u!.name} sub={u!.country} /></li>)}</ul>}
          </section>
          <section className="panel" aria-labelledby="pro-h">
            <div className="panel-pad border-b border-line"><h2 id="pro-h">Your profile</h2></div>
            <div className="panel-pad">
              {profileIsEmpty(profile) ? <p className="text-sm text-muted">Add your results and test scores to check them against published requirements.</p> :
                <p className="text-sm">{overview.filled} of {overview.total} profile areas filled: {overview.strengths.filter((s) => s.filled).map((s) => s.area.toLowerCase()).join(", ") || "none"}.</p>}
              <Link to="/analyzer" className="btn btn-sm mt-3">{profileIsEmpty(profile) ? "Start your profile" : "Open the analyzer"}</Link> <Link to="/match" className="btn btn-sm mt-3">Find matches</Link>
            </div>
          </section>
          <section className="panel" aria-labelledby="cov-h">
            <div className="panel-pad border-b border-line"><h2 id="cov-h">What the data covers</h2></div>
            <div className="panel-pad space-y-2 text-sm">
              <p>{m.counts.universities} universities, {m.counts.programs} programmes, {m.counts.scholarships} scholarships, {m.counts.sources} sources.</p>
              <p className="flex flex-wrap items-center gap-2">Latest verification <Freshness verifiedOn={m.dataVerifiedOn} /></p>
              <p className="text-muted">Coverage is uneven: many university sites could not be read, so those records are limited to basic facts. <Link to="/about">How coverage works</Link> · <Link to="/data-quality">Data quality report</Link></p>
              <ProvLegend />
            </div>
          </section>
        </div>
      </div>
      {recentUnis.length === 0 && savedUnis.length === 0 && apps.length === 0 && <div className="mt-6"><EmptyState title="Start with a university" action={<Link to="/universities" className="btn btn-primary">Browse universities</Link>}>Open any university to see its tuition, English-test minimums and deadlines, each with a source link.</EmptyState></div>}
    </div>
  );
}
