"use client";
import { useMemo } from "react";
import Link from "next/link";
import { ScanSearch, Files, BadgeCheck, ListChecks, CalendarClock, FileUp, Library, GitCompareArrows, Building2, ArrowRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHead } from "@/components/shell";
import { Empty, ErrorBox, Skeleton, useAsync, useNow } from "@/components/ui";
import { StatusBadge, DeadlineBadge } from "@/components/tender-bits";
import { loadWorkspace, fitFor } from "@/lib/client/workspace";
import { collectDeadlines } from "@/lib/core/deadlines";
import { formatDate } from "@/lib/core/dates";
import { TENDER_STATUS_LABELS, type TenderStatus } from "@/lib/core/types";
import { ago } from "@/lib/client/format";

function Stat({ icon, label, value, note, href }: { icon: React.ReactNode; label: string; value: string | number; note?: string; href?: string }) {
  const body = (
    <div className="card card-pad grid gap-2 h-full" style={{ transition: "border-color .15s" }}>
      <div className="flex items-center gap-2 mute text-sm">{icon}{label}</div>
      <div className="display text-[2.1rem] font-semibold leading-none">{value}</div>
      {note && <div className="hint">{note}</div>}
    </div>
  );
  return href ? <Link href={href} className="no-underline" style={{ color: "inherit" }}>{body}</Link> : body;
}

export default function Dashboard() {
  const { data, error, loading, reload } = useAsync(loadWorkspace, []);
  const now = useNow();

  const view = useMemo(() => {
    if (!data) return null;
    const fits = data.docs.map((d) => fitFor(d, data.profile));
    const dls = collectDeadlines(data.docs.map((d) => ({ id: d.id, title: d.title || d.name, analysis: d.analysis })), now);
    const upcoming = dls.filter((d) => d.kind === "submission" && d.state !== "passed");
    const counts = new Map<TenderStatus, number>();
    data.list.forEach((d) => counts.set(d.tenderStatus, (counts.get(d.tenderStatus) ?? 0) + 1));
    return { fits, upcoming, allDeadlines: dls, byStatus: [...counts].map(([k, v]) => ({ name: TENDER_STATUS_LABELS[k], value: v })).sort((a, b) => b.value - a.value) };
  }, [data, now]);

  if (loading) return <div className="page"><PageHead title="Dashboard" /><div className="grid-auto">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={118} />)}</div></div>;
  if (error || !data || !view) return <div className="page"><PageHead title="Dashboard" /><ErrorBox message={error ?? "Could not load your workspace."} onRetry={reload} /></div>;

  const { stats, list, profile } = data;
  const pending = stats.checklist.total - stats.checklist.done;
  const eligible = view.fits.filter((f) => f === "eligible").length;
  const profileSet = !!profile && !!profile.companyName;

  if (list.length === 0) return (
    <div className="page"><PageHead title="Dashboard" />
      <div className="card"><Empty icon={<ScanSearch size={40} />} title="No tenders yet" action={<Link className="btn btn-primary" href="/app/analyse/"><FileUp size={16} /> Analyse a tender</Link>}>
        Add a tender document and TenderLens will pull out the eligibility rules, deadlines, documents and risks, each with its page number. Your numbers will appear here.
      </Empty></div></div>
  );

  return (
    <div className="page">
      <PageHead title="Dashboard" sub="Counts below come from the tenders you have added to this browser's workspace. Nothing is pre-filled."
        actions={<Link className="btn btn-primary" href="/app/analyse/"><FileUp size={16} /> Analyse a tender</Link>} />

      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
        <Stat icon={<ScanSearch size={16} />} label="Tenders analysed" value={stats.analysed} note={`${stats.tenders} added in total`} href="/app/library/" />
        <Stat icon={<Files size={16} />} label="Documents processed" value={stats.documentsProcessed} note={`${stats.pagesProcessed} pages read`} href="/app/library/" />
        <Stat icon={<BadgeCheck size={16} />} label="Eligible opportunities" value={profileSet ? eligible : "–"} note={profileSet ? "No clause marked not satisfied, from your own entries" : "Add a company profile to see this"} href={profileSet ? "/app/library/" : undefined} />
        <Stat icon={<ListChecks size={16} />} label="Pending compliance items" value={stats.checklist.total ? pending : "–"} note={stats.checklist.total ? `${stats.checklist.done} of ${stats.checklist.total} done` : "Open a tender to build its checklist"} />
        <Stat icon={<CalendarClock size={16} />} label="Upcoming deadlines" value={view.upcoming.length} note="Bid deadlines the tenders state" href="/app/deadlines/" />
      </div>

      <div className="grid gap-5 mt-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card card-pad grid gap-4" aria-labelledby="up">
          <div className="flex items-center justify-between"><h2 id="up" className="text-lg">Next deadlines</h2><Link href="/app/deadlines/" className="text-sm">All deadlines</Link></div>
          {view.upcoming.length === 0 ? <p className="mute">No upcoming bid deadline. Either none of your tenders states one, or they have all passed.</p> : (
            <ul className="grid gap-2 list-none p-0 m-0">
              {view.upcoming.slice(0, 5).map((d, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-2 hairline first:border-0">
                  <div className="min-w-0"><Link href={`/app/tender/?id=${d.docId}`} className="font-semibold break-words">{d.docTitle}</Link><div className="hint">{formatDate(d.iso)}</div></div>
                  <DeadlineBadge iso={d.iso} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card card-pad grid gap-3" aria-labelledby="st">
          <h2 id="st" className="text-lg">Tenders by status</h2>
          <div style={{ height: 210 }} role="img" aria-label={`Tenders by status: ${view.byStatus.map((s) => `${s.name} ${s.value}`).join(", ")}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={view.byStatus} layout="vertical" margin={{ left: 4, right: 28, top: 4, bottom: 4 }}>
                <CartesianGrid horizontal={false} stroke="var(--line)" />
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis type="category" dataKey="name" width={96} tick={{ fill: "var(--text-2)", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "var(--line-soft)" }} contentStyle={{ background: "var(--surface-solid)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--text)" }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18} animationDuration={700}>
                  {view.byStatus.map((_, i) => <Cell key={i} fill="#2f6bff" />)}
                  <LabelList dataKey="value" position="right" fill="var(--text-2)" fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid gap-5 mt-5 lg:grid-cols-2">
        <section className="card card-pad grid gap-3" aria-labelledby="rt">
          <div className="flex items-center justify-between"><h2 id="rt" className="text-lg">Recent tenders</h2><Link href="/app/library/" className="text-sm">Library</Link></div>
          <ul className="grid gap-1 list-none p-0 m-0">
            {list.slice(0, 6).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hairline first:border-0">
                <div className="min-w-0"><Link href={`/app/tender/?id=${d.id}`} className="font-semibold break-words">{d.title || d.name}</Link><div className="hint">{ago(d.createdAt)} · {d.processing === "analysed" ? `${d.pageCount} pages` : "not analysed yet"}</div></div>
                <StatusBadge status={d.tenderStatus} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card card-pad grid gap-3" aria-labelledby="ac">
          <h2 id="ac" className="text-lg">Recent activity</h2>
          {stats.activity.length === 0 ? <p className="mute">Nothing yet.</p> : <ul className="grid gap-1 list-none p-0 m-0">{stats.activity.slice(0, 7).map((a) => <li key={a.id} className="flex justify-between gap-3 py-2 hairline first:border-0 text-sm"><span className="t2 break-words">{a.message}</span><span className="hint shrink-0">{ago(a.at)}</span></li>)}</ul>}
        </section>
      </div>

      <section className="mt-5 grid gap-3" aria-labelledby="qa">
        <h2 id="qa" className="text-lg">Quick actions</h2>
        <div className="grid-auto">
          {[{ h: "/app/analyse/", i: <FileUp size={18} />, t: "Analyse a tender", s: "Upload a PDF, DOCX or TXT" }, { h: "/app/compare/", i: <GitCompareArrows size={18} />, t: "Compare tenders", s: "See differences side by side" }, { h: "/app/library/", i: <Library size={18} />, t: "Open the library", s: "Search, filter and reanalyse" }, { h: "/app/settings/", i: <Building2 size={18} />, t: profileSet ? "Edit company profile" : "Add company profile", s: "Used for eligibility checks" }]
            .map((q) => <Link key={q.h + q.t} href={q.h} className="card card-pad no-underline flex items-center gap-3" style={{ color: "inherit" }}><span style={{ color: "var(--blue-text)" }}>{q.i}</span><span className="grid"><strong>{q.t}</strong><span className="hint">{q.s}</span></span><ArrowRight size={15} className="ml-auto mute" /></Link>)}
        </div>
      </section>
    </div>
  );
}
