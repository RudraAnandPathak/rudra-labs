"use client";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Network } from "lucide-react";
import { Chip, Disclaimer, Empty, ErrorState, Ident, LoadingBlock, PageHeader, Panel, PanelTitle, ScoreBar, SourceNote } from "@/components/ui";
import { EntitySearch } from "@/components/EntitySearch";
import { PublicationMini } from "@/components/PublicationCard";
import { RelatedTrials } from "@/components/RelatedTrials";
import { useApi } from "@/lib/hooks";
import type { MedlinePlusTopic, OtDisease, Publication } from "@/lib/types";
import { ws } from "@/lib/workspace";

interface DiseaseResponse {
  disease: OtDisease;
  consumerSummary: MedlinePlusTopic | null;
  consumerSummaryError: string | null;
  publications: { total: number; results: Publication[] } | null;
  retrievedAt: string;
  sources: { name: string; url: string }[];
}

const EVIDENCE: Record<string, string> = {
  genetic_association: "Genetics",
  somatic_mutation: "Somatic",
  known_drug: "Drugs",
  clinical: "Clinical",
  affected_pathway: "Pathways",
  rna_expression: "Expression",
  literature: "Literature",
  animal_model: "Animal models",
};

const SECTION_ORDER = ["overview", "causes", "risk", "symptoms", "diagnosis", "treatment", "prevention", "other"];

function Established() {
  return <Chip tone="cyan">Established reference</Chip>;
}
function Emerging() {
  return <Chip tone="warn">Emerging research</Chip>;
}

function DiseaseDetail({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<DiseaseResponse>("diseases/get", { id });
  useEffect(() => {
    if (data) ws.visit({ type: "disease", id, label: data.disease.name, href: `/diseases/?id=${id}` });
  }, [data, id]);
  if (loading) return <LoadingBlock label="Retrieving disease intelligence" lines={10} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const d = data.disease;
  const mp = data.consumerSummary;
  const sections = mp ? [...mp.sections].sort((a, b) => SECTION_ORDER.indexOf(a.kind) - SECTION_ORDER.indexOf(b.kind)) : [];
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-[2rem] md:text-[2.4rem] text-white leading-tight first-letter:uppercase">{d.name}</h2>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Ident href={`https://platform.opentargets.org/disease/${d.id}`}>{d.id}</Ident>
            {d.therapeuticAreas.filter((t) => t.name !== "phenotype").map((t) => (
              <Chip key={t.id}>{t.name}</Chip>
            ))}
          </div>
        </div>
        <a href={`/graph/?type=disease&ref=${encodeURIComponent(d.id)}`} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-cyan text-navy text-sm font-medium hover:bg-[#5fe6ff]">
          <Network size={16} /> Explore in knowledge graph
        </a>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6 mt-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Panel>
            <PanelTitle aside={<Established />}>Description</PanelTitle>
            {d.description ? <p className="reading text-soft/90">{d.description}</p> : <p className="text-muted">No ontology description is available for this term.</p>}
            {d.synonyms.length > 0 && <p className="text-[13px] text-muted mt-3">Also known as: {d.synonyms.slice(0, 8).join("; ")}</p>}
            <p className="text-xs text-muted mt-3">Definition from the disease ontology used by Open Targets (EFO/MONDO).</p>
          </Panel>

          <Panel>
            <PanelTitle aside={<Established />}>Overview, risk factors, symptoms and prevention</PanelTitle>
            {mp && sections.length ? (
              <div className="flex flex-col gap-5">
                {sections.map((s, i) => (
                  <div key={i}>
                    <h3 className="text-[15px] text-white mb-1">{s.heading}</h3>
                    {s.text.includes(" • ") ? (
                      <>
                        {s.text.split(" • ")[0].trim() && <p className="reading text-soft/85">{s.text.split(" • ")[0]}</p>}
                        <ul className="reading list-disc pl-5 text-soft/85 space-y-0.5 marker:text-cyan/70">
                          {s.text.split(" • ").slice(1).map((li, k) => <li key={k}>{li.trim()}</li>)}
                        </ul>
                      </>
                    ) : (
                      <p className="reading text-soft/85 whitespace-pre-line">{s.text}</p>
                    )}
                  </div>
                ))}
                <p className="text-xs text-muted">
                  Consumer-level summary from{" "}
                  <a href={mp.url} className="text-cyan hover:underline" target="_blank" rel="noopener noreferrer">
                    MedlinePlus: {mp.title}
                  </a>{" "}
                  ({mp.organization ?? "U.S. National Library of Medicine"}).
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {data.consumerSummaryError ?? `MedlinePlus has no health topic that matches “${d.name}”. Rare or very specific disease terms often have no consumer summary; see the clinical features and associated genes below.`}
              </p>
            )}
          </Panel>

          {d.phenotypes.length > 0 && (
            <Panel>
              <PanelTitle aside={<Established />}>Clinical features (HPO)</PanelTitle>
              <div className="flex flex-wrap gap-1.5">
                {d.phenotypes.map((p) => (
                  <a key={p.id} href={`https://hpo.jax.org/browse/term/${p.id.replace("_", ":")}`} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-2.5 py-1 text-[13px] text-soft/85 hover:border-cyan/50">
                    {p.name}
                  </a>
                ))}
              </div>
              <p className="text-xs text-muted mt-3">
                {d.phenotypeCount} Human Phenotype Ontology annotations; showing {d.phenotypes.length}. Features recorded for the condition, not a checklist for diagnosis.
              </p>
            </Panel>
          )}

          <Panel>
            <PanelTitle aside={<span className="text-xs text-muted">{d.targetCount.toLocaleString("en")} associated targets</span>}>Associated genes and proteins</PanelTitle>
            {d.targets.length === 0 ? (
              <p className="text-sm text-muted">No target associations recorded.</p>
            ) : (
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[560px] text-[13.5px]">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="font-normal py-2 pr-3">Gene</th>
                      <th className="font-normal py-2 pr-3 w-40">Association score</th>
                      <th className="font-normal py-2">Evidence types</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.targets.map((t) => (
                      <tr key={t.ensemblId} className="border-t border-line/60 align-top">
                        <td className="py-2.5 pr-3">
                          <a href={`/genes/?symbol=${encodeURIComponent(t.symbol)}`} className="text-white hover:text-cyan font-medium">
                            {t.symbol}
                          </a>
                          <div className="text-xs text-muted">{t.name}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            <ScoreBar value={t.score} />
                            <span className="tabular-nums text-xs text-soft/80 w-9">{t.score.toFixed(2)}</span>
                          </div>
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {t.evidence
                              .sort((a, b) => b.score - a.score)
                              .map((e) => (
                                <a key={e.type} href={`https://platform.opentargets.org/evidence/${t.ensemblId}/${d.id}`} target="_blank" rel="noopener noreferrer" title={`score ${e.score.toFixed(2)}`} className="rounded border border-line px-1.5 py-0.5 text-[11.5px] text-soft/75 hover:border-cyan/50">
                                  {EVIDENCE[e.type] ?? e.type}
                                </a>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-muted mt-3">
              Open Targets association scores (0–1) summarise the strength of genetic, clinical, expression, pathway, animal-model and literature evidence. A high score is not proof that the gene causes the disease. Evidence links open the underlying records.
            </p>
          </Panel>

          {d.drugs.length > 0 && (
            <Panel>
              <PanelTitle aside={<span className="text-xs text-muted">{d.drugCount} drugs and candidates</span>}>Drugs and clinical candidates</PanelTitle>
              <ul className="grid sm:grid-cols-2 gap-x-6">
                {d.drugs.slice(0, 20).map((dr) => (
                  <li key={dr.chemblId} className="flex items-center justify-between gap-3 py-2 border-b border-line/50">
                    <a href={`/drugs/?chembl=${dr.chemblId}`} className="text-soft hover:text-cyan capitalize text-[14px]">
                      {dr.name.toLowerCase()}
                    </a>
                    <Chip tone={dr.stage === "APPROVAL" ? "ok" : "neutral"}>{dr.stageLabel}</Chip>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted mt-3">Maximum clinical stage reached for this indication (ChEMBL via Open Targets). Development stage is not proof of effectiveness, and nothing here is a treatment recommendation.</p>
            </Panel>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <Panel>
            <PanelTitle aside={<Emerging />}>Latest research</PanelTitle>
            {data.publications?.results.length ? (
              <>
                <ul>
                  {data.publications.results.map((p) => (
                    <PublicationMini key={p.id} p={p} />
                  ))}
                </ul>
                <a href={`/research/?q=${encodeURIComponent(`"${d.name}"`)}&sort=date`} className="inline-block mt-3 text-sm text-cyan hover:underline">
                  Search all {data.publications.total.toLocaleString("en")} publications
                </a>
              </>
            ) : (
              <p className="text-sm text-muted">No recent publications found or Europe PMC was unavailable.</p>
            )}
            <p className="text-xs text-muted mt-2">Newest publications mentioning this disease in the title or keywords. Individual new studies, and especially preprints, may not be confirmed.</p>
          </Panel>
          <Panel>
            <PanelTitle aside={<Emerging />}>Clinical trials</PanelTitle>
            <RelatedTrials condition={d.name} />
          </Panel>
          {d.parents.length > 0 && (
            <Panel>
              <PanelTitle>Broader categories</PanelTitle>
              <ul className="text-sm space-y-1.5">
                {d.parents.map((p) => (
                  <li key={p.id}>
                    <a href={`/diseases/?id=${p.id}`} className="text-soft hover:text-cyan">
                      {p.name}
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Disclaimer>Educational information only. It cannot diagnose a condition or guide treatment; talk to a qualified clinician about personal health questions.</Disclaimer>
          <SourceNote sources={data.sources} retrievedAt={data.retrievedAt} />
        </aside>
      </div>
    </div>
  );
}

function DiseaseExplorer() {
  const id = useSearchParams().get("id");
  return (
    <>
      <PageHeader
        title="Disease intelligence"
        description="Search a disease to see its ontology definition, a reviewed consumer summary, clinical features, associated genes with evidence scores, drugs in development, recent research and registered trials."
      />
      <EntitySearch<{ results: { id: string; name: string; description?: string }[] }>
        path="diseases/search"
        label="Search diseases"
        placeholder="Search a disease, e.g. Parkinson disease, asthma, cystic fibrosis"
        map={(d) => d.results.map((r) => ({ key: r.id, title: r.name, subtitle: r.description ?? r.id, href: `/diseases/?id=${r.id}` }))}
      />
      {id ? (
        <DiseaseDetail id={id} key={id} />
      ) : (
        <div className="mt-8">
          <Empty title="Choose a disease to explore.">
            Popular: <a className="text-cyan hover:underline" href="/diseases/?id=MONDO_0005180">Parkinson disease</a>,{" "}
            <a className="text-cyan hover:underline" href="/diseases/?id=MONDO_0004979">asthma</a>,{" "}
            <a className="text-cyan hover:underline" href="/diseases/?id=MONDO_0009061">cystic fibrosis</a>,{" "}
            <a className="text-cyan hover:underline" href="/diseases/?id=MONDO_0007254">breast cancer</a>.
          </Empty>
        </div>
      )}
    </>
  );
}

export default function DiseasesPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <DiseaseExplorer />
    </Suspense>
  );
}
