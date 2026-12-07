"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from "lucide-react";
import { Button, Chip, Disclaimer, Empty, ErrorState, Ident, Input, LoadingBlock, PageHeader, Panel, PanelTitle, prettyStatus, Select, SourceNote, cx } from "@/components/ui";
import { phaseLabel, statusTone } from "@/components/RelatedTrials";
import { useApi } from "@/lib/hooks";
import type { Trial } from "@/lib/types";
import { ws } from "@/lib/workspace";

const STATUSES = ["RECRUITING", "NOT_YET_RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION", "COMPLETED", "SUSPENDED", "TERMINATED", "WITHDRAWN"];
const PHASES: [string, string][] = [
  ["EARLY_PHASE1", "Early phase 1"],
  ["PHASE1", "Phase 1"],
  ["PHASE2", "Phase 2"],
  ["PHASE3", "Phase 3"],
  ["PHASE4", "Phase 4"],
  ["NA", "Not applicable"],
];
const FIELDS = ["condition", "intervention", "title", "term", "location", "status", "phase", "sort"] as const;
type Form = Record<(typeof FIELDS)[number], string>;

const REG_NOTE = "A registered clinical trial records that a study is planned or under way. Registration alone is not evidence that the intervention is safe or effective; look for published, peer-reviewed results.";

function TrialDetail({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<{ trial: Trial; retrievedAt: string; source: { name: string; url: string } }>("trials/get", { id });
  useEffect(() => {
    if (data) ws.visit({ type: "trial", id, label: `${id}: ${data.trial.title}`, href: `/trials/?id=${id}` });
  }, [data, id]);
  if (loading) return <LoadingBlock label="Retrieving trial record" lines={8} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const t = data.trial;
  return (
    <div>
      <a href="/trials/" className="text-sm text-muted hover:text-soft">Clinical trial explorer</a>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <Ident href={t.url}>{t.nctId}</Ident>
        <Chip tone={statusTone(t.status)}>{prettyStatus(t.status)}</Chip>
        <Chip>{phaseLabel(t.phases)}</Chip>
        {t.studyType && <Chip>{prettyStatus(t.studyType)}</Chip>}
        {t.hasResults && <Chip tone="cyan">Results posted</Chip>}
      </div>
      <h1 className="font-serif text-[1.9rem] md:text-[2.2rem] leading-tight text-white mt-3 max-w-4xl">{t.title}</h1>
      {t.officialTitle && t.officialTitle !== t.title && <p className="text-soft/70 mt-2 max-w-4xl">{t.officialTitle}</p>}
      <div className="mt-4"><Disclaimer>{REG_NOTE}</Disclaimer></div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6 mt-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Panel>
            <PanelTitle>Study description</PanelTitle>
            {t.summary && <p className="reading text-soft/90 whitespace-pre-line">{t.summary}</p>}
            {t.description && (
              <details className="mt-3">
                <summary className="text-sm text-cyan cursor-pointer">Detailed description</summary>
                <p className="reading text-soft/85 whitespace-pre-line mt-2">{t.description}</p>
              </details>
            )}
          </Panel>
          <Panel>
            <PanelTitle>Interventions and outcomes</PanelTitle>
            <ul className="space-y-1.5 text-[14px]">
              {t.interventions.map((i, k) => (
                <li key={k}>
                  <span className="text-muted text-xs mr-2">{prettyStatus(i.type ?? "Other")}</span>
                  {i.name}
                </li>
              ))}
            </ul>
            {t.primaryOutcomes.length > 0 && (
              <>
                <h3 className="text-[14px] text-white mt-4 mb-1.5">Primary outcome measures</h3>
                <ul className="list-disc pl-5 text-[14px] text-soft/85 space-y-1">
                  {t.primaryOutcomes.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
          {t.eligibility?.criteria && (
            <Panel>
              <PanelTitle>Eligibility criteria</PanelTitle>
              <p className="text-sm text-muted mb-2">
                Sex: {prettyStatus(t.eligibility.sex ?? "ALL")}. Age: {t.eligibility.minimumAge ?? "no minimum"} to {t.eligibility.maximumAge ?? "no maximum"}. Healthy volunteers: {t.eligibility.healthyVolunteers ? "yes" : "no"}.
              </p>
              <p className="font-serif text-[14.5px] leading-relaxed text-soft/85 whitespace-pre-line max-h-96 overflow-y-auto scrollbar-thin">{t.eligibility.criteria}</p>
            </Panel>
          )}
        </div>
        <aside className="flex flex-col gap-6">
          <Panel>
            <dl className="space-y-3 text-[14px]">
              <div><dt className="text-xs text-muted">Sponsor</dt><dd>{t.sponsor ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted">Conditions</dt><dd>{t.conditions.join(", ")}</dd></div>
              <div><dt className="text-xs text-muted">Start date</dt><dd>{t.startDate ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted">Completion date</dt><dd>{t.completionDate ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted">Enrolment</dt><dd>{t.enrollment?.toLocaleString("en") ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted">Last updated</dt><dd>{t.lastUpdate ?? "—"}</dd></div>
            </dl>
            <a href={t.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm text-cyan hover:underline">
              <ExternalLink size={14} /> Original record on ClinicalTrials.gov
            </a>
          </Panel>
          <Panel>
            <PanelTitle aside={<span className="text-xs text-muted">{t.locations.length} sites</span>}>Locations</PanelTitle>
            {t.locations.length ? (
              <ul className="text-[13.5px] space-y-1.5 max-h-80 overflow-y-auto scrollbar-thin">
                {t.locations.map((l, i) => (
                  <li key={i}>
                    {l.facility ?? "Site"}
                    <span className="text-muted">, {[l.city, l.country].filter(Boolean).join(", ")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No locations listed.</p>
            )}
          </Panel>
          <SourceNote sources={[data.source]} retrievedAt={data.retrievedAt} />
        </aside>
      </div>
    </div>
  );
}

function CompareTable({ trials, onRemove }: { trials: Trial[]; onRemove: (id: string) => void }) {
  const rows: [string, (t: Trial) => React.ReactNode][] = [
    ["Status", (t) => <Chip tone={statusTone(t.status)}>{prettyStatus(t.status)}</Chip>],
    ["Phase", (t) => phaseLabel(t.phases)],
    ["Sponsor", (t) => t.sponsor ?? "—"],
    ["Conditions", (t) => t.conditions.join(", ")],
    ["Interventions", (t) => t.interventions.map((i) => i.name).join(", ")],
    ["Enrolment", (t) => t.enrollment?.toLocaleString("en") ?? "—"],
    ["Start", (t) => t.startDate ?? "—"],
    ["Completion", (t) => t.completionDate ?? "—"],
    ["Countries", (t) => t.countries.join(", ") || "—"],
    ["Primary outcomes", (t) => t.primaryOutcomes.slice(0, 2).join("; ") || "—"],
    ["Results posted", (t) => (t.hasResults ? "Yes" : "No")],
  ];
  return (
    <Panel className="mb-6">
      <PanelTitle>Trial comparison</PanelTitle>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead>
            <tr>
              <th className="w-32" />
              {trials.map((t) => (
                <th key={t.nctId} className="text-left font-normal p-2 align-bottom">
                  <div className="flex items-start justify-between gap-2">
                    <a href={`/trials/?id=${t.nctId}`} className="text-soft hover:text-cyan line-clamp-3">{t.title}</a>
                    <button onClick={() => onRemove(t.nctId)} aria-label={`Remove ${t.nctId}`} className="text-muted hover:text-white"><X size={14} /></button>
                  </div>
                  <span className="font-mono text-[11px] text-cyan/90">{t.nctId}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, fn]) => (
              <tr key={label} className="border-t border-line/60 align-top">
                <th scope="row" className="text-left text-muted font-normal p-2">{label}</th>
                {trials.map((t) => (
                  <td key={t.nctId} className="p-2 text-soft/90">{fn(t)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted mt-3">{REG_NOTE}</p>
    </Panel>
  );
}

function TrialSearch() {
  const sp = useSearchParams();
  const router = useRouter();
  const spKey = sp.toString();
  const initial = useMemo(() => {
    const s = new URLSearchParams(spKey);
    return Object.fromEntries(FIELDS.map((f) => [f, s.get(f) ?? ""])) as Form;
  }, [spKey]);
  const [form, setForm] = useState<Form>(initial);
  const [tokens, setTokens] = useState<string[]>([""]);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Trial[]>([]);
  useEffect(() => {
    setForm(initial);
    setTokens([""]);
    setPage(1);
  }, [initial]);
  const active = !!(initial.condition || initial.intervention || initial.title || initial.term || initial.location);
  const { data, error, loading, reload } = useApi<{ total: number; nextPageToken: string | null; results: Trial[]; source: { name: string; url: string }; retrievedAt: string }>(
    active ? "trials/search" : null,
    { ...initial, pageSize: 10, pageToken: tokens[page - 1] },
  );
  const statuses = form.status ? form.status.split(",") : [];
  const phases = form.phase ? form.phase.split(",") : [];
  const toggle = (k: "status" | "phase", v: string) => {
    const cur = k === "status" ? statuses : phases;
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    setForm({ ...form, [k]: next.join(",") });
  };
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const f of FIELDS) if (form[f]) q.set(f, form[f]);
    const href = `/trials/?${q.toString()}`;
    ws.search("Clinical trials", [form.condition, form.intervention, form.title, form.term, form.location].filter(Boolean).join(", "), href);
    router.replace(href);
  }
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Clinical trial explorer" description="Search the ClinicalTrials.gov registry by disease, intervention, title, location and status. Select up to four studies to compare them side by side." />
      <form onSubmit={submit} className="glass rounded-2xl p-4 md:p-5 mb-6" role="search" aria-label="Search clinical trials">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input label="Disease or condition" value={form.condition} onChange={set("condition")} placeholder="e.g. type 2 diabetes" />
          <Input label="Intervention" value={form.intervention} onChange={set("intervention")} placeholder="e.g. semaglutide" />
          <Input label="Study title" value={form.title} onChange={set("title")} placeholder="Words in the title" />
          <Input label="Any field" value={form.term} onChange={set("term")} placeholder="Keyword anywhere in the record" />
          <Input label="Location" value={form.location} onChange={set("location")} placeholder="City or country, e.g. India" />
          <Select label="Sort by" value={form.sort || "relevance"} onChange={set("sort")}>
            <option value="relevance">Relevance</option>
            <option value="updated">Recently updated</option>
            <option value="start">Start date (newest)</option>
          </Select>
        </div>
        <fieldset className="mt-4">
          <legend className="text-[13px] text-muted mb-1.5">Recruitment status</legend>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <button type="button" key={s} onClick={() => toggle("status", s)} aria-pressed={statuses.includes(s)} className={cx("rounded-full border px-2.5 py-1 text-xs transition-colors", statuses.includes(s) ? "border-cyan/60 bg-cyan/10 text-cyan" : "border-line text-soft/75 hover:text-white")}>
                {prettyStatus(s)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-3">
          <legend className="text-[13px] text-muted mb-1.5">Phase</legend>
          <div className="flex flex-wrap gap-1.5">
            {PHASES.map(([v, l]) => (
              <button type="button" key={v} onClick={() => toggle("phase", v)} aria-pressed={phases.includes(v)} className={cx("rounded-full border px-2.5 py-1 text-xs transition-colors", phases.includes(v) ? "border-cyan/60 bg-cyan/10 text-cyan" : "border-line text-soft/75 hover:text-white")}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <Button type="submit" variant="primary" className="mt-4">
          <Search size={16} /> Search trials
        </Button>
      </form>

      {selected.length > 0 && <CompareTable trials={selected} onRemove={(id) => setSelected((s) => s.filter((t) => t.nctId !== id))} />}

      {!active ? (
        <Empty title="Search the registry to begin.">
          Try <a className="text-cyan hover:underline" href="/trials/?condition=Alzheimer%20disease&status=RECRUITING">recruiting Alzheimer&rsquo;s studies</a> or <a className="text-cyan hover:underline" href="/trials/?intervention=CAR-T&phase=PHASE2,PHASE3">CAR-T phase 2–3 trials</a>.
        </Empty>
      ) : loading ? (
        <LoadingBlock label="Searching ClinicalTrials.gov" lines={8} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          <p className="text-sm mb-3">
            <span className="text-white tabular-nums">{data.total.toLocaleString("en")}</span> <span className="text-muted">registered studies, page {page}</span>
          </p>
          {data.results.length === 0 ? (
            <Empty title="No registered studies matched.">Remove a status or phase filter.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {data.results.map((t) => {
                const sel = selected.some((s) => s.nctId === t.nctId);
                return (
                  <li key={t.nctId} className="rounded-2xl border border-line/80 bg-deep/55 p-5">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Ident href={t.url}>{t.nctId}</Ident>
                      <Chip tone={statusTone(t.status)}>{prettyStatus(t.status)}</Chip>
                      <span className="text-xs text-muted">{phaseLabel(t.phases)}</span>
                      {t.hasResults && <Chip tone="cyan">Results posted</Chip>}
                    </div>
                    <a href={`/trials/?id=${t.nctId}`} className="text-[16px] text-white hover:text-cyan leading-snug font-medium">
                      {t.title}
                    </a>
                    <p className="text-[13px] text-muted mt-1.5">
                      {t.sponsor}
                      {t.startDate ? `, started ${t.startDate}` : ""}
                      {t.completionDate ? `, completion ${t.completionDate}` : ""}
                      {t.countries.length ? `, ${t.countries.slice(0, 3).join(", ")}${t.countries.length > 3 ? ` +${t.countries.length - 3}` : ""}` : ""}
                    </p>
                    <p className="text-[13.5px] text-soft/80 mt-1">Interventions: {t.interventions.map((i) => i.name).join(", ") || "—"}</p>
                    {t.summary && <p className="font-serif text-[14.5px] text-soft/80 mt-2 line-clamp-2">{t.summary}</p>}
                    <label className="inline-flex items-center gap-2 mt-3 text-[13px] text-soft/80 cursor-pointer">
                      <input type="checkbox" className="accent-cyan h-4 w-4" checked={sel} disabled={!sel && selected.length >= 4} onChange={() => setSelected((s) => (sel ? s.filter((x) => x.nctId !== t.nctId) : [...s, t]))} />
                      Compare
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center justify-between mt-6">
            <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
              <ChevronLeft size={16} /> Previous
            </Button>
            <Button
              onClick={() => {
                if (data.nextPageToken) setTokens((tk) => [...tk.slice(0, page), data.nextPageToken!]);
                setPage((p) => p + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              disabled={!data.nextPageToken}
            >
              Next <ChevronRight size={16} />
            </Button>
          </div>
          <div className="mt-5 space-y-2">
            <Disclaimer>{REG_NOTE}</Disclaimer>
            <SourceNote sources={[data.source]} retrievedAt={data.retrievedAt} />
          </div>
        </>
      ) : null}
    </>
  );
}

function TrialsRouter() {
  const id = useSearchParams().get("id");
  return id ? <TrialDetail id={id} key={id} /> : <TrialSearch />;
}

export default function TrialsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <TrialsRouter />
    </Suspense>
  );
}
