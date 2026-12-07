"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Network } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Chip, Disclaimer, Empty, ErrorState, Ident, LoadingBlock, PageHeader, Panel, PanelTitle, SourceNote, cx } from "@/components/ui";
import { EntitySearch } from "@/components/EntitySearch";
import { PublicationMini } from "@/components/PublicationCard";
import { RelatedTrials } from "@/components/RelatedTrials";
import { useApi } from "@/lib/hooks";
import type { DrugLabel, OtDrug, Publication } from "@/lib/types";
import { ws } from "@/lib/workspace";

interface DrugResponse {
  name: string;
  label: DrugLabel | null;
  molecule: OtDrug | null;
  moleculeError: string | null;
  approvals: { applicationNumber: string; sponsor?: string; products: { brandName?: string; dosageForm?: string; route?: string; marketingStatus?: string; ingredients: string[] }[]; originalApproval?: string; latestSubmission?: string; url: string }[];
  adverseEvents: { totalReports: number; seriousReports: number | null; topReactions: { term: string; count: number }[]; lastUpdated?: string; caveat: string } | null;
  adverseEventsError: string | null;
  publications: { total: number; results: Publication[] } | null;
  retrievedAt: string;
  sources: { name: string; url: string }[];
  disclaimer: string;
}

interface SearchResp {
  labels: { id: string; brandNames: string[]; genericNames: string[]; manufacturers: string[]; routes: string[] }[];
  molecules: { id: string; name: string; description?: string }[];
}

function LabelSection({ s }: { s: { key: string; title: string; text: string } }) {
  const [open, setOpen] = useState(s.key === "indications_and_usage" || s.key === "boxed_warning");
  const long = s.text.length > 700;
  return (
    <div className={cx("rounded-xl border p-4", s.key === "boxed_warning" ? "border-warn/40 bg-warn/5" : "border-line/70")}>
      <h3 className="text-[14.5px] text-white">{s.title}</h3>
      <p className={cx("font-serif text-[14.5px] leading-relaxed text-soft/85 mt-1.5 whitespace-pre-line", !open && long && "line-clamp-4")}>{s.text}</p>
      {long && (
        <button onClick={() => setOpen(!open)} className="text-[13px] text-cyan mt-1 hover:underline" aria-expanded={open}>
          {open ? "Show less" : "Read full section"}
        </button>
      )}
    </div>
  );
}

function DrugDetail({ params }: { params: Record<string, string> }) {
  const { data, error, loading, reload } = useApi<DrugResponse>("drugs/get", params);
  useEffect(() => {
    if (data) ws.visit({ type: "drug", id: JSON.stringify(params), label: data.molecule?.name ?? data.label?.brandNames[0] ?? data.name, href: `/drugs/?${new URLSearchParams(params).toString()}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  if (loading) return <LoadingBlock label="Retrieving openFDA, Drugs@FDA, FAERS and ChEMBL records" lines={10} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const { label, molecule: m, adverseEvents: ae } = data;
  const title = m?.name ?? label?.genericNames[0] ?? data.name;
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-[2.2rem] text-white leading-tight capitalize">{title.toLowerCase()}</h2>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {m && <Ident href={`https://www.ebi.ac.uk/chembl/compound_report_card/${m.chemblId}/`}>{m.chemblId}</Ident>}
            {m?.drugType && <Chip>{m.drugType}</Chip>}
            {m?.stageLabel && <Chip tone={m.stage === "APPROVAL" ? "ok" : "neutral"}>Max stage: {m.stageLabel}</Chip>}
            {label?.pharmClasses.map((c) => (
              <Chip key={c} tone="cyan">
                {c.replace(" [EPC]", "")}
              </Chip>
            ))}
          </div>
        </div>
        {m && (
          <a href={`/graph/?type=drug&ref=${m.chemblId}`} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-cyan text-navy text-sm font-medium hover:bg-[#5fe6ff]">
            <Network size={16} /> Explore in knowledge graph
          </a>
        )}
      </div>
      <div className="mt-4">
        <Disclaimer>{data.disclaimer}</Disclaimer>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6 mt-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Panel>
            <PanelTitle>Active ingredients and product</PanelTitle>
            {label ? (
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-[14px]">
                <div>
                  <dt className="text-xs text-muted">Active substances</dt>
                  <dd>{label.substances.join(", ") || "Not listed"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Brand names on this label</dt>
                  <dd>{label.brandNames.join(", ") || "None"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Route</dt>
                  <dd className="capitalize">{label.routes.join(", ").toLowerCase() || "Not listed"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Label holder</dt>
                  <dd>{label.manufacturers.join(", ") || "Not listed"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Label effective date</dt>
                  <dd>{label.effectiveDate ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Mechanism class (FDA)</dt>
                  <dd>{label.mechanismClasses.map((c) => c.replace(" [MoA]", "")).join(", ") || "Not listed"}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-muted">openFDA has no structured product label for this substance (it may not be marketed in the United States).</p>
            )}
            {label && (
              <p className="text-xs text-muted mt-3">
                One representative label is shown; many manufacturers hold labels for the same substance.{" "}
                <a href={label.url} className="text-cyan hover:underline" target="_blank" rel="noopener noreferrer">
                  Open this label on DailyMed
                </a>
                .
              </p>
            )}
          </Panel>

          <Panel>
            <PanelTitle>Regulatory information (Drugs@FDA)</PanelTitle>
            {data.approvals.length ? (
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[560px] text-[13.5px]">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="font-normal py-2 pr-3">Application</th>
                      <th className="font-normal py-2 pr-3">Sponsor</th>
                      <th className="font-normal py-2 pr-3">Original approval</th>
                      <th className="font-normal py-2">Products</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.approvals.map((a) => (
                      <tr key={a.applicationNumber} className="border-t border-line/60 align-top">
                        <td className="py-2 pr-3"><Ident href={a.url}>{a.applicationNumber}</Ident></td>
                        <td className="py-2 pr-3 text-soft/85">{a.sponsor}</td>
                        <td className="py-2 pr-3 tabular-nums">{a.originalApproval ?? "—"}</td>
                        <td className="py-2 text-soft/80">
                          {a.products.slice(0, 3).map((p, i) => (
                            <div key={i}>
                              {p.brandName} ({p.dosageForm?.toLowerCase()}, {p.marketingStatus})
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">No Drugs@FDA application records matched.</p>
            )}
          </Panel>

          {label?.sections.length ? (
            <section aria-labelledby="label-h">
              <h2 id="label-h" className="text-[17px] text-white font-medium mb-3">
                Label sections: approved uses and warnings
              </h2>
              <div className="flex flex-col gap-3">
                {label.sections.map((s) => (
                  <LabelSection key={s.key} s={s} />
                ))}
              </div>
              <p className="text-xs text-muted mt-2">Text from the FDA structured product label. Approved uses apply to the U.S. label shown and may differ in other countries.</p>
            </section>
          ) : null}

          <Panel>
            <PanelTitle>Reported adverse reactions (FAERS)</PanelTitle>
            {ae ? (
              <>
                <div className="rounded-xl border border-warn/40 bg-warn/5 p-3 text-[13.5px] text-soft/90 mb-4">{ae.caveat}</div>
                <div className="flex flex-wrap gap-8 mb-4">
                  <div>
                    <div className="text-xl text-white tabular-nums">{ae.totalReports.toLocaleString("en")}</div>
                    <div className="text-xs text-muted">reports mentioning this drug</div>
                  </div>
                  {ae.seriousReports !== null && (
                    <div>
                      <div className="text-xl text-white tabular-nums">{ae.seriousReports.toLocaleString("en")}</div>
                      <div className="text-xs text-muted">classed as serious by the reporter</div>
                    </div>
                  )}
                </div>
                {ae.topReactions.length > 0 && (
                  <div className="h-[420px]" role="img" aria-label={`Most frequently reported reaction terms: ${ae.topReactions.slice(0, 5).map((r) => r.term).join(", ")}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ae.topReactions.map((r) => ({ term: r.term.toLowerCase(), count: r.count }))} layout="vertical" margin={{ left: 8, right: 24 }}>
                        <XAxis type="number" stroke="#8793A8" fontSize={11} tickFormatter={(v: number) => v.toLocaleString("en")} />
                        <YAxis type="category" dataKey="term" width={170} stroke="#8793A8" fontSize={11.5} tick={{ fill: "#c9d2e3" }} />
                        <Tooltip cursor={{ fill: "rgba(0,213,255,0.06)" }} contentStyle={{ background: "#101A30", border: "1px solid #22304f", borderRadius: 10, fontSize: 12 }} formatter={(v) => [Number(v).toLocaleString("en"), "reports"]} />
                        <Bar dataKey="count" fill="#00D5FF" radius={[0, 4, 4, 0]} barSize={14} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <p className="text-xs text-muted mt-2">Counts of reports listing each MedDRA reaction term{ae.lastUpdated ? `; FAERS data updated ${ae.lastUpdated}` : ""}. One report can list several reactions.</p>
              </>
            ) : (
              <p className="text-sm text-muted">{data.adverseEventsError ?? "No FAERS reports matched this name."}</p>
            )}
          </Panel>
        </div>

        <aside className="flex flex-col gap-6">
          <Panel>
            <PanelTitle>Mechanism of action</PanelTitle>
            {m?.mechanisms.length ? (
              <ul className="space-y-3">
                {m.mechanisms.map((mo, i) => (
                  <li key={i} className="text-[14px]">
                    <p className="text-soft">{mo.mechanism}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {mo.targets.slice(0, 10).map((t) => (
                        <a key={t.ensemblId} href={`/genes/?symbol=${t.symbol}`} className="font-mono text-[11.5px] text-cyan/90 hover:underline">
                          {t.symbol}
                        </a>
                      ))}
                      {mo.targets.length > 10 && <span className="text-xs text-muted">+{mo.targets.length - 10} more</span>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{data.moleculeError ?? "No curated mechanism found in ChEMBL/Open Targets."}</p>
            )}
          </Panel>
          {m?.indications.length ? (
            <Panel>
              <PanelTitle aside={<span className="text-xs text-muted">{m.indicationCount} records</span>}>Indications in development or approved</PanelTitle>
              <ul>
                {m.indications.slice(0, 14).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-line/40">
                    <a href={`/diseases/?id=${d.id}`} className="text-[13.5px] text-soft hover:text-cyan">
                      {d.name}
                    </a>
                    <Chip tone={d.stage === "APPROVAL" ? "ok" : "neutral"}>{d.stageLabel}</Chip>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted mt-2">From ChEMBL clinical records. Development stage is not proof of effectiveness.</p>
            </Panel>
          ) : null}
          {m?.warnings.length ? (
            <Panel>
              <PanelTitle>Regulatory warnings (ChEMBL)</PanelTitle>
              <ul className="text-[13.5px] space-y-1">
                {m.warnings.map((w, i) => (
                  <li key={i}>
                    {w.type}: {w.toxicityClass}
                    {w.country ? ` (${w.country})` : ""}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel>
            <PanelTitle>Clinical trials</PanelTitle>
            <RelatedTrials intervention={m?.name ?? data.name} />
          </Panel>
          <Panel>
            <PanelTitle>Related research</PanelTitle>
            {data.publications?.results.length ? (
              <ul>
                {data.publications.results.map((p) => (
                  <PublicationMini key={p.id} p={p} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No publications retrieved.</p>
            )}
          </Panel>
          <SourceNote sources={data.sources} retrievedAt={data.retrievedAt} />
        </aside>
      </div>
    </div>
  );
}

function DrugsExplorer() {
  const sp = useSearchParams();
  const params: Record<string, string> = {};
  for (const k of ["name", "label", "chembl"]) {
    const v = sp.get(k);
    if (v) params[k] = v;
  }
  const hasQuery = Object.keys(params).length > 0;
  return (
    <>
      <PageHeader
        title="Drug intelligence"
        description="U.S. labels, approvals and adverse-event reports from openFDA, with mechanisms, targets and indications from ChEMBL via Open Targets. For research and education; no personal medication advice."
      />
      <EntitySearch<SearchResp>
        path="drugs/search"
        label="Search drugs"
        placeholder="Generic or brand name, e.g. metformin, imatinib, Humira"
        map={(d) => [
          ...d.molecules.map((m) => ({ key: `m-${m.id}`, title: m.name.toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), subtitle: `${m.id} (ChEMBL molecule)`, href: `/drugs/?chembl=${m.id}` })),
          ...d.labels.slice(0, 8).map((l) => ({ key: `l-${l.id}`, title: l.brandNames[0] ?? l.genericNames[0] ?? "Label", subtitle: `${l.genericNames.join(", ")}${l.manufacturers[0] ? `, ${l.manufacturers[0]}` : ""} (FDA label)`, href: `/drugs/?label=${l.id}&name=${encodeURIComponent(l.genericNames[0] ?? "")}` })),
        ]}
      />
      {hasQuery ? (
        <DrugDetail params={params} key={JSON.stringify(params)} />
      ) : (
        <div className="mt-8">
          <Empty title="Choose a drug to explore.">
            Try <a href="/drugs/?chembl=CHEMBL1431&name=metformin" className="text-cyan hover:underline">metformin</a>, <a href="/drugs/?chembl=CHEMBL941&name=imatinib" className="text-cyan hover:underline">imatinib</a> or <a href="/drugs/?chembl=CHEMBL1201580&name=adalimumab" className="text-cyan hover:underline">adalimumab</a>.
          </Empty>
        </div>
      )}
    </>
  );
}

export default function DrugsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <DrugsExplorer />
    </Suspense>
  );
}
