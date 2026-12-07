"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Box, Network } from "lucide-react";
import { Chip, Empty, ErrorState, Ident, LoadingBlock, PageHeader, Panel, PanelTitle, ScoreBar, Select, SourceNote, Tabs } from "@/components/ui";
import { EntitySearch } from "@/components/EntitySearch";
import { PublicationMini } from "@/components/PublicationCard";
import { apiGet } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import type { GeneSummary, OtTarget, ProteinRecord, Publication } from "@/lib/types";
import { ws } from "@/lib/workspace";

interface GeneResponse {
  gene: GeneSummary;
  ensembl: { id: string; biotype?: string; assembly?: string; seqRegion?: string; start?: number; end?: number; strand?: number; url: string } | null;
  ensemblError: string | null;
  proteins: { accession: string; reviewed: boolean; name: string; genes: string[]; length?: number; url: string }[];
  proteinsError: string | null;
  target: OtTarget | null;
  targetError: string | null;
  publications: { total: number; results: Publication[] } | null;
  retrievedAt: string;
  sources: { name: string; url: string }[];
}

const ORGS = [
  ["human", "Human"],
  ["mouse", "Mouse"],
  ["rat", "Rat"],
  ["zebrafish", "Zebrafish"],
  ["fly", "Fruit fly"],
  ["yeast", "Yeast"],
];

function Missing({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

function GeneDetail({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<GeneResponse>("genes/get", { id });
  useEffect(() => {
    if (data) ws.visit({ type: "gene", id, label: `${data.gene.symbol} (${data.gene.organism.split(" (")[0]})`, href: `/genes/?id=${id}` });
  }, [data, id]);
  if (loading) return <LoadingBlock label="Retrieving NCBI Gene, Ensembl, UniProt and Open Targets records" lines={10} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const g = data.gene;
  const t = data.target;
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-[2.4rem] text-white leading-none">{g.symbol}</h2>
          <p className="text-soft/80 mt-2 text-[15px]">{g.name}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            <span className="text-sm text-muted italic">{g.organism}</span>
            <Ident href={g.url}>NCBI Gene {g.ncbiId}</Ident>
            {data.ensembl && <Ident href={data.ensembl.url}>{data.ensembl.id}</Ident>}
            {g.omim.map((m) => (
              <Ident key={m} href={`https://omim.org/entry/${m}`}>
                OMIM {m}
              </Ident>
            ))}
          </div>
        </div>
        {t && (
          <a href={`/graph/?type=gene&ref=${t.ensemblId}`} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-cyan text-navy text-sm font-medium hover:bg-[#5fe6ff]">
            <Network size={16} /> Explore in knowledge graph
          </a>
        )}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6 mt-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Panel>
            <PanelTitle>Biological function</PanelTitle>
            {g.summary ? <p className="reading text-soft/90">{g.summary}</p> : <Missing>NCBI Gene has no RefSeq summary for this gene.</Missing>}
            {t?.functionDescriptions.length ? (
              <div className="mt-4">
                <h3 className="text-[14px] text-white mb-1">Protein function (UniProt)</h3>
                <p className="reading text-soft/85 text-[15px]">{t.functionDescriptions[0]}</p>
              </div>
            ) : null}
            {g.aliases.length > 0 && <p className="text-[13px] text-muted mt-3">Aliases: {g.aliases.join(", ")}</p>}
          </Panel>

          <Panel>
            <PanelTitle>Genomic location</PanelTitle>
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-[14px]">
              <div>
                <dt className="text-muted text-[13px]">Chromosome</dt>
                <dd className="text-white">{g.chromosome ?? "Not available"}</dd>
              </div>
              <div>
                <dt className="text-muted text-[13px]">Cytogenetic band</dt>
                <dd className="text-white">{g.mapLocation ?? "Not available"}</dd>
              </div>
              {g.genomic && (
                <div>
                  <dt className="text-muted text-[13px]">NCBI coordinates</dt>
                  <dd className="font-mono text-[12.5px] text-soft">
                    {g.genomic.accession}:{g.genomic.start.toLocaleString("en")}–{g.genomic.end.toLocaleString("en")}
                    {g.genomic.exons ? `, ${g.genomic.exons} exons` : ""}
                  </dd>
                </div>
              )}
              {data.ensembl?.start && (
                <div>
                  <dt className="text-muted text-[13px]">Ensembl ({data.ensembl.assembly})</dt>
                  <dd className="font-mono text-[12.5px] text-soft">
                    chr{data.ensembl.seqRegion}:{data.ensembl.start.toLocaleString("en")}–{data.ensembl.end?.toLocaleString("en")} ({data.ensembl.strand === 1 ? "+" : "−"} strand), {data.ensembl.biotype?.replace(/_/g, " ")}
                  </dd>
                </div>
              )}
            </dl>
            {data.ensemblError && <p className="text-xs text-warn mt-2">{data.ensemblError}</p>}
          </Panel>

          <Panel>
            <PanelTitle>Associated proteins</PanelTitle>
            {data.proteins.length ? (
              <ul className="divide-y divide-line/60">
                {data.proteins.map((p) => (
                  <li key={p.accession} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <a href={`/genes/?tab=protein&protein=${p.accession}`} className="text-soft hover:text-cyan">
                        {p.name}
                      </a>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Ident href={p.url}>{p.accession}</Ident>
                        {p.length && <span className="text-xs text-muted">{p.length} aa</span>}
                      </div>
                    </div>
                    <Chip tone={p.reviewed ? "cyan" : "neutral"}>{p.reviewed ? "Reviewed (Swiss-Prot)" : "Unreviewed (TrEMBL)"}</Chip>
                  </li>
                ))}
              </ul>
            ) : (
              <Missing>{data.proteinsError ?? "UniProt lists no protein entry with this exact gene name for this organism."}</Missing>
            )}
          </Panel>

          <Panel>
            <PanelTitle aside={t ? <span className="text-xs text-muted">{t.biologicalProcesses.length} GO terms</span> : undefined}>Biological processes</PanelTitle>
            {t?.biologicalProcesses.length ? (
              <div className="flex flex-wrap gap-1.5">
                {t.biologicalProcesses.slice(0, 40).map((b) => (
                  <a key={b.id} href={`https://www.ebi.ac.uk/QuickGO/term/${b.id}`} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-2.5 py-0.5 text-[12.5px] text-soft/85 hover:border-cyan/50" title={b.id}>
                    {b.name}
                  </a>
                ))}
              </div>
            ) : (
              <Missing>{data.targetError ?? "No Gene Ontology biological-process annotations available."}</Missing>
            )}
            {t?.pathways.length ? (
              <>
                <h3 className="text-[14px] text-white mt-5 mb-2">Reactome pathways</h3>
                <ul className="grid sm:grid-cols-2 gap-x-6 text-[13.5px]">
                  {t.pathways.slice(0, 16).map((p) => (
                    <li key={p.id} className="py-1.5 border-b border-line/40">
                      <a href={`/visual-lab/?pathway=${p.id}`} className="text-soft hover:text-cyan">
                        {p.name}
                      </a>
                      {p.topLevel && <span className="block text-xs text-muted">{p.topLevel}</span>}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </Panel>

          <Panel>
            <PanelTitle aside={t ? <span className="text-xs text-muted">{t.diseaseCount.toLocaleString("en")} associations</span> : undefined}>Known disease associations</PanelTitle>
            {t?.diseases.length ? (
              <ul>
                {t.diseases.map((d) => (
                  <li key={d.id} className="grid grid-cols-[1fr_140px_40px] items-center gap-3 py-2 border-b border-line/40">
                    <a href={`/diseases/?id=${d.id}`} className="text-[14px] text-soft hover:text-cyan truncate">
                      {d.name}
                    </a>
                    <ScoreBar value={d.score} />
                    <a href={`https://platform.opentargets.org/evidence/${t.ensemblId}/${d.id}`} target="_blank" rel="noopener noreferrer" className="text-xs text-soft/70 tabular-nums hover:text-cyan" title="Open evidence">
                      {d.score.toFixed(2)}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <Missing>{data.targetError ?? "No disease associations recorded."}</Missing>
            )}
            <p className="text-xs text-muted mt-3">Open Targets association scores (0–1) summarise evidence strength. They do not establish causation.</p>
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          {t?.drugs.length ? (
            <Panel>
              <PanelTitle>Drugs targeting {g.symbol}</PanelTitle>
              <ul>
                {t.drugs.slice(0, 12).map((d) => (
                  <li key={d.chemblId} className="flex items-center justify-between gap-2 py-2 border-b border-line/40">
                    <a href={`/drugs/?chembl=${d.chemblId}`} className="text-sm text-soft hover:text-cyan capitalize">
                      {d.name.toLowerCase()}
                    </a>
                    <Chip tone={d.stage === "APPROVAL" ? "ok" : "neutral"}>{d.stageLabel}</Chip>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel>
            <PanelTitle>Associated research</PanelTitle>
            {data.publications?.results.length ? (
              <>
                <ul>
                  {data.publications.results.map((p) => (
                    <PublicationMini key={p.id} p={p} />
                  ))}
                </ul>
                <a href={`/research/?q=${encodeURIComponent(g.symbol)}&sort=date`} className="inline-block mt-3 text-sm text-cyan hover:underline">
                  Search {data.publications.total.toLocaleString("en")} publications
                </a>
              </>
            ) : (
              <Missing>No publications retrieved.</Missing>
            )}
          </Panel>
          <SourceNote sources={data.sources} retrievedAt={data.retrievedAt} />
        </aside>
      </div>
    </div>
  );
}

function ProteinDetail({ acc }: { acc: string }) {
  const { data, error, loading, reload } = useApi<{ protein: ProteinRecord; retrievedAt: string; source: { name: string; url: string } }>("proteins/get", { id: acc });
  useEffect(() => {
    if (data) ws.visit({ type: "protein", id: acc, label: data.protein.name, href: `/genes/?tab=protein&protein=${acc}` });
  }, [data, acc]);
  if (loading) return <LoadingBlock label="Retrieving UniProt entry" lines={8} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const p = data.protein;
  const sortedPdb = [...p.pdb].sort((a, b) => parseFloat(a.resolution ?? "99") - parseFloat(b.resolution ?? "99"));
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-[2rem] text-white leading-tight">{p.name}</h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            <Ident href={p.url}>UniProt {p.accession}</Ident>
            <Chip tone={p.reviewed ? "cyan" : "neutral"}>{p.reviewed ? "Reviewed (Swiss-Prot)" : "Unreviewed (TrEMBL)"}</Chip>
            <span className="text-sm text-muted italic">{p.organism}</span>
            {p.genes.length > 0 && <span className="text-sm text-soft/80">Gene: {p.genes.join(", ")}</span>}
          </div>
        </div>
        <a href={`/graph/?type=protein&ref=${p.accession}`} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-cyan text-navy text-sm font-medium hover:bg-[#5fe6ff]">
          <Network size={16} /> Explore in knowledge graph
        </a>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6 mt-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Panel>
            <PanelTitle>Biological function</PanelTitle>
            {p.functions.length ? p.functions.map((f, i) => <p key={i} className="reading text-soft/90 mb-3">{f}</p>) : <Missing>UniProt has no function annotation for this entry.</Missing>}
            {p.subcellularLocations.length > 0 && <p className="text-[13.5px] text-muted mt-2">Subcellular location: {p.subcellularLocations.join(", ")}</p>}
            <dl className="flex flex-wrap gap-x-8 gap-y-2 mt-4 text-sm">
              {p.length && (
                <div>
                  <dt className="text-muted text-xs">Length</dt>
                  <dd>{p.length.toLocaleString("en")} amino acids</dd>
                </div>
              )}
              {p.massDa && (
                <div>
                  <dt className="text-muted text-xs">Mass</dt>
                  <dd>{(p.massDa / 1000).toFixed(1)} kDa</dd>
                </div>
              )}
            </dl>
          </Panel>
          <Panel>
            <PanelTitle aside={<span className="text-xs text-muted">{p.pdb.length} experimental structures</span>}>Structural information</PanelTitle>
            {p.alphafold && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 mb-3">
                <div>
                  <p className="text-sm text-white">AlphaFold predicted model</p>
                  <p className="text-xs text-muted">Computational prediction, not an experimentally determined structure.</p>
                </div>
                <a href={`/visual-lab/?alphafold=${p.accession}`} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line text-[13px] hover:border-cyan/50">
                  <Box size={14} /> View in 3D
                </a>
              </div>
            )}
            {sortedPdb.length ? (
              <div className="overflow-x-auto scrollbar-thin max-h-80">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-deep">
                    <tr className="text-left text-muted">
                      <th className="font-normal py-1.5 pr-3">PDB entry</th>
                      <th className="font-normal py-1.5 pr-3">Method</th>
                      <th className="font-normal py-1.5 pr-3">Resolution</th>
                      <th className="font-normal py-1.5 pr-3">Chains / residues</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPdb.slice(0, 60).map((s) => (
                      <tr key={s.id} className="border-t border-line/50">
                        <td className="py-1.5 pr-3"><Ident href={`https://www.rcsb.org/structure/${s.id}`}>{s.id}</Ident></td>
                        <td className="py-1.5 pr-3 text-soft/80">{s.method}</td>
                        <td className="py-1.5 pr-3 tabular-nums">{s.resolution === "-" ? "—" : s.resolution}</td>
                        <td className="py-1.5 pr-3 font-mono text-[11.5px] text-soft/70">{s.chains}</td>
                        <td className="py-1.5"><a href={`/visual-lab/?pdb=${s.id}`} className="text-cyan text-xs hover:underline">3D</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Missing>No experimental structures are cross-referenced in UniProt.</Missing>
            )}
          </Panel>
          <Panel>
            <PanelTitle>Biological processes (Gene Ontology)</PanelTitle>
            {p.biologicalProcesses.length ? (
              <div className="flex flex-wrap gap-1.5">
                {p.biologicalProcesses.slice(0, 50).map((b) => (
                  <a key={b.id} href={`https://www.ebi.ac.uk/QuickGO/term/${b.id}`} target="_blank" rel="noopener noreferrer" title={`${b.id}${b.evidence ? `, evidence ${b.evidence}` : ""}`} className="rounded-full border border-line px-2.5 py-0.5 text-[12.5px] text-soft/85 hover:border-cyan/50">
                    {b.name}
                  </a>
                ))}
              </div>
            ) : (
              <Missing>No biological-process annotations.</Missing>
            )}
          </Panel>
          {p.diseases.length > 0 && (
            <Panel>
              <PanelTitle>Involvement in disease (UniProt)</PanelTitle>
              <ul className="space-y-3">
                {p.diseases.map((d) => (
                  <li key={d.name}>
                    <p className="text-white text-[14.5px]">
                      {d.name} {d.acronym && <span className="text-muted">({d.acronym})</span>}{" "}
                      {d.mim && <Ident href={`https://omim.org/entry/${d.mim}`}>MIM {d.mim}</Ident>}
                    </p>
                    {d.description && <p className="text-[13.5px] text-soft/75 mt-0.5">{d.description}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <aside className="flex flex-col gap-6">
          {p.genes[0] && (
            <Panel>
              <PanelTitle>Related gene</PanelTitle>
              <a href={`/genes/?symbol=${encodeURIComponent(p.genes[0])}`} className="text-cyan hover:underline">
                Open {p.genes[0]} in the gene explorer
              </a>
            </Panel>
          )}
          {p.reactome.length > 0 && (
            <Panel>
              <PanelTitle>Reactome pathways</PanelTitle>
              <ul className="text-[13.5px] space-y-1.5">
                {p.reactome.slice(0, 15).map((r) => (
                  <li key={r.id}>
                    <a href={`/visual-lab/?pathway=${r.id}`} className="text-soft hover:text-cyan">
                      {r.name}
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel>
            <PanelTitle>Related publications</PanelTitle>
            {p.pubmedIds.length ? (
              <>
                <p className="text-sm text-muted mb-2">Literature cited in the UniProt entry ({p.pubmedIds.length} shown).</p>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {p.pubmedIds.slice(0, 24).map((id) => (
                    <a key={id} href={`/research/paper/?id=MED:${id}`} className="font-mono text-xs text-cyan/90 hover:underline">
                      PMID {id}
                    </a>
                  ))}
                </div>
              </>
            ) : (
              <Missing>No citations listed.</Missing>
            )}
          </Panel>
          <SourceNote sources={[data.source]} retrievedAt={data.retrievedAt} />
        </aside>
      </div>
    </div>
  );
}

function SymbolResolver({ symbol, organism }: { symbol: string; organism: string }) {
  const [msg, setMsg] = useState("Looking up gene symbol");
  useEffect(() => {
    apiGet<{ results: GeneSummary[] }>("genes/search", { q: symbol, organism })
      .then((r) => {
        const hit = r.results.find((g) => g.symbol.toUpperCase() === symbol.toUpperCase()) ?? r.results[0];
        if (hit) window.location.replace(`/genes/?id=${hit.ncbiId}`);
        else setMsg(`NCBI Gene has no ${organism} gene with symbol ${symbol}.`);
      })
      .catch((e) => setMsg(e.message));
  }, [symbol, organism]);
  return <p className="mt-8 text-muted">{msg}</p>;
}

function GenesExplorer() {
  const sp = useSearchParams();
  const id = sp.get("id");
  const protein = sp.get("protein");
  const symbol = sp.get("symbol");
  const [tab, setTab] = useState<"gene" | "protein">(sp.get("tab") === "protein" || protein ? "protein" : "gene");
  const [organism, setOrganism] = useState("human");
  return (
    <>
      <PageHeader
        title="Gene & protein explorer"
        description="Gene records from NCBI Gene and Ensembl, protein records from UniProtKB, and disease, pathway and drug links from Open Targets. Annotations that a source does not provide are shown as missing, never filled in."
      />
      <Tabs
        label="Explorer mode"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "gene", label: "Genes" },
          { value: "protein", label: "Proteins" },
        ]}
      />
      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          {tab === "gene" ? (
            <EntitySearch<{ results: GeneSummary[] }>
              key={`g-${organism}`}
              path="genes/search"
              params={{ organism }}
              label="Search genes"
              placeholder="Gene symbol or name, e.g. BRCA1, insulin, CFTR"
              map={(d) => d.results.map((g) => ({ key: g.ncbiId, title: `${g.symbol}: ${g.name}`, subtitle: `${g.organism}${g.mapLocation ? `, ${g.mapLocation}` : ""}`, href: `/genes/?id=${g.ncbiId}` }))}
            />
          ) : (
            <EntitySearch<{ results: { accession: string; name: string; genes: string[]; organism: string; reviewed: boolean }[] }>
              key={`p-${organism}`}
              path="proteins/search"
              params={{ organism }}
              label="Search proteins"
              placeholder="Protein name, gene or accession, e.g. hemoglobin, P69905"
              map={(d) => d.results.map((p) => ({ key: p.accession, title: p.name, subtitle: `${p.accession}${p.genes[0] ? `, gene ${p.genes[0]}` : ""}, ${p.organism}${p.reviewed ? ", reviewed" : ""}`, href: `/genes/?tab=protein&protein=${p.accession}` }))}
            />
          )}
        </div>
        <Select aria-label="Organism" value={organism} onChange={(e) => setOrganism(e.target.value)} className="h-12 sm:w-44">
          {ORGS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>
      {symbol && !id ? (
        <SymbolResolver symbol={symbol} organism={organism} />
      ) : tab === "protein" && protein ? (
        <ProteinDetail acc={protein} key={protein} />
      ) : tab === "gene" && id ? (
        <GeneDetail id={id} key={id} />
      ) : (
        <div className="mt-8">
          <Empty title={tab === "gene" ? "Choose a gene to explore." : "Choose a protein to explore."}>
            {tab === "gene" ? (
              <>
                Try <a href="/genes/?id=7157" className="text-cyan hover:underline">TP53</a>, <a href="/genes/?id=1080" className="text-cyan hover:underline">CFTR</a> or <a href="/genes/?id=672" className="text-cyan hover:underline">BRCA1</a>.
              </>
            ) : (
              <>
                Try <a href="/genes/?tab=protein&protein=P69905" className="text-cyan hover:underline">hemoglobin subunit alpha</a> or <a href="/genes/?tab=protein&protein=P01308" className="text-cyan hover:underline">insulin</a>.
              </>
            )}
          </Empty>
        </div>
      )}
    </>
  );
}

export default function GenesPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <GenesExplorer />
    </Suspense>
  );
}
