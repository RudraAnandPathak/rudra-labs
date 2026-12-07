"use client";
import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Button, Chip, cx, Empty, ErrorState, Ident, Input, LoadingBlock, PageHeader, Panel, PanelTitle, Tabs } from "@/components/ui";
import { MitosisDiagram, PHASES } from "@/components/MitosisDiagram";
import { CELL_PARTS, NEURON_PARTS, type CellPart, type NeuronPart } from "@/components/three/parts";
import { useApi, useReducedMotion } from "@/lib/hooks";

const DnaScene = dynamic(() => import("@/components/three/BioScenes").then((m) => m.DnaScene), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });
const CellScene = dynamic(() => import("@/components/three/BioScenes").then((m) => m.CellScene), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });
const NeuronScene = dynamic(() => import("@/components/three/BioScenes").then((m) => m.NeuronScene), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });
const MolViewer = dynamic(() => import("@/components/MolViewer").then((m) => m.MolViewer), { ssr: false, loading: () => <div className="skeleton h-[460px] w-full" /> });

type Tab = "dna" | "cell" | "neuron" | "protein" | "molecule" | "pathway" | "process";

function Illustrative() {
  return <Chip tone="warn">Illustrative model, not experimental data</Chip>;
}
function Experimental({ children }: { children: React.ReactNode }) {
  return <Chip tone="cyan">{children}</Chip>;
}

const HBB = "ATGGTGCATCTGACTCCTGAGGAGAAGTCT";

function DnaTab() {
  const reduced = useReducedMotion();
  const [seq, setSeq] = useState(HBB);
  const [hl, setHl] = useState(19);
  const clean = seq.toUpperCase().replace(/[^ACGT]/g, "").slice(0, 60);
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div className="rounded-2xl border border-line overflow-hidden h-[520px] bg-navy sci-grid">
        <DnaScene sequence={clean || "ATGC"} highlight={hl} reduced={reduced} />
      </div>
      <aside className="flex flex-col gap-4">
        <Panel>
          <PanelTitle aside={<Illustrative />}>DNA double helix</PanelTitle>
          <p className="text-[14px] text-soft/85">
            Proportions follow B-form DNA: about 10.5 base pairs per turn, 0.34 nm between pairs and a 2 nm diameter. Adenine pairs with thymine (blue tones) and guanine with cytosine (violet tones). Drag to rotate.
          </p>
          <div className="mt-4">
            <Input label="Sequence (one strand, up to 60 bases)" value={seq} onChange={(e) => setSeq(e.target.value)} className="font-mono" />
          </div>
          <p className="text-xs text-muted mt-2">{clean.length} base pairs, {(clean.length / 10.5).toFixed(1)} helical turns, GC content {clean.length ? Math.round(((clean.match(/[GC]/g)?.length ?? 0) / clean.length) * 100) : 0}%.</p>
          <label className="block mt-3 text-[13px] text-muted">
            Highlight base pair {hl + 1}
            <input type="range" min={0} max={Math.max(0, clean.length - 1)} value={Math.min(hl, clean.length - 1)} onChange={(e) => setHl(Number(e.target.value))} className="w-full accent-cyan" />
          </label>
          <p className="font-mono text-[12px] break-all mt-1">
            {clean.split("").map((b, i) => (
              <span key={i} className={i === hl ? "text-navy bg-cyan rounded px-px" : "text-soft/70"}>{b}</span>
            ))}
          </p>
        </Panel>
        {seq === HBB && (
          <Panel>
            <p className="text-[13.5px] text-soft/85">
              The default sequence is the first 30 coding bases of the human <a href="/genes/?symbol=HBB" className="text-cyan hover:underline">HBB</a> (beta-globin) gene. The highlighted A sits in the codon (GAG, glutamate) where an A→T substitution produces the sickle-cell variant (GTG, valine). Try changing it to T.
            </p>
          </Panel>
        )}
      </aside>
    </div>
  );
}

function PartsPanel<T extends string>({ parts, active, onPick, title }: { parts: Record<T, { label: string; text: string }>; active: T | null; onPick: (p: T) => void; title: string }) {
  return (
    <Panel>
      <PanelTitle aside={<Illustrative />}>{title}</PanelTitle>
      <ul className="flex flex-wrap gap-1.5 mb-4">
        {(Object.keys(parts) as T[]).map((k) => (
          <li key={k}>
            <button onClick={() => onPick(k)} aria-pressed={active === k} className={cx("rounded-full border px-2.5 py-1 text-xs", active === k ? "border-cyan bg-cyan/10 text-cyan" : "border-line text-soft/80 hover:text-white")}>
              {parts[k].label}
            </button>
          </li>
        ))}
      </ul>
      {active ? (
        <div aria-live="polite">
          <h3 className="text-white">{parts[active].label}</h3>
          <p className="text-[14px] text-soft/85 mt-1">{parts[active].text}</p>
        </div>
      ) : (
        <p className="text-sm text-muted">Select a structure in the list or click it in the model.</p>
      )}
      <p className="text-xs text-muted mt-4">Shapes, sizes and counts are simplified for teaching and are not drawn to scale.</p>
    </Panel>
  );
}

function CellTab() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState<CellPart | null>("nucleus");
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div className="rounded-2xl border border-line overflow-hidden h-[520px] bg-navy sci-grid">
        <CellScene active={active} onPick={setActive} reduced={reduced} />
      </div>
      <PartsPanel parts={CELL_PARTS} active={active} onPick={setActive} title="Animal cell structure" />
    </div>
  );
}

function NeuronTab() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState<NeuronPart | null>("axon");
  const [firing, setFiring] = useState(!reduced);
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div className="rounded-2xl border border-line overflow-hidden h-[520px] bg-navy sci-grid relative">
        <NeuronScene active={active} onPick={setActive} firing={firing} reduced={false} />
        <Button size="sm" className="absolute top-3 right-3" onClick={() => setFiring((f) => !f)} aria-pressed={firing}>
          {firing ? "Pause action potential" : "Fire an action potential"}
        </Button>
      </div>
      <PartsPanel parts={NEURON_PARTS} active={active} onPick={setActive} title="Neuron structure" />
    </div>
  );
}

function ProteinTab({ initialPdb, initialAf }: { initialPdb: string | null; initialAf: string | null }) {
  const [pdbInput, setPdbInput] = useState(initialPdb ?? (initialAf ? "" : "1TUP"));
  const [req, setReq] = useState<{ kind: "pdb" | "alphafold"; id: string }>(initialAf ? { kind: "alphafold", id: initialAf } : { kind: "pdb", id: initialPdb ?? "1TUP" });
  const { data, error, loading, reload } = useApi<{ text: string; format: "pdb" | "cif"; source: { name: string; url: string }; meta?: { title?: string; method?: string; resolution?: number; released?: string; citation?: { title?: string; pmid?: number; year?: number }; meanPlddt?: number; created?: string } }>(
    req.kind === "pdb" ? "structures/pdb" : "structures/alphafold",
    { id: req.id },
  );
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div>
        <form
          className="flex gap-2 mb-3"
          onSubmit={(e) => {
            e.preventDefault();
            const v = pdbInput.trim().toUpperCase();
            if (/^[0-9][A-Z0-9]{3}$/.test(v)) setReq({ kind: "pdb", id: v });
            else if (/^[A-Z][0-9][A-Z0-9]{3,8}$/.test(v)) setReq({ kind: "alphafold", id: v });
          }}
        >
          <div className="flex-1">
            <Input aria-label="PDB ID or UniProt accession" value={pdbInput} onChange={(e) => setPdbInput(e.target.value)} placeholder="PDB ID (e.g. 1TUP, 6VXX) or UniProt accession for AlphaFold (e.g. P04637)" />
          </div>
          <Button type="submit" variant="primary">Load structure</Button>
        </form>
        {loading && <LoadingBlock label="Downloading structure file" lines={4} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && !loading && <MolViewer key={req.kind + req.id} data={data.text} format={data.format} kind="protein" />}
      </div>
      <aside className="flex flex-col gap-4">
        <Panel>
          <PanelTitle aside={req.kind === "pdb" ? <Experimental>Experimental structure</Experimental> : <Chip tone="violet">Predicted model</Chip>}>{req.kind === "pdb" ? `PDB ${req.id}` : `AlphaFold ${req.id}`}</PanelTitle>
          {data?.meta?.title && <p className="text-[14px] text-soft/90">{data.meta.title}</p>}
          <dl className="text-[13px] mt-3 space-y-1">
            {data?.meta?.method && <div><dt className="inline text-muted">Method: </dt><dd className="inline">{data.meta.method}</dd></div>}
            {data?.meta?.resolution && <div><dt className="inline text-muted">Resolution: </dt><dd className="inline">{data.meta.resolution} Å</dd></div>}
            {data?.meta?.released && <div><dt className="inline text-muted">Released: </dt><dd className="inline">{data.meta.released}</dd></div>}
            {typeof data?.meta?.meanPlddt === "number" && <div><dt className="inline text-muted">Mean pLDDT confidence: </dt><dd className="inline">{data.meta.meanPlddt.toFixed(1)} / 100</dd></div>}
          </dl>
          {data?.meta?.citation?.title && (
            <p className="text-xs text-muted mt-3">
              Primary citation: {data.meta.citation.title} ({data.meta.citation.year}){" "}
              {data.meta.citation.pmid && <a className="text-cyan hover:underline" href={`/research/paper/?id=MED:${data.meta.citation.pmid}`}>PMID {data.meta.citation.pmid}</a>}
            </p>
          )}
          {req.kind === "alphafold" && <p className="text-xs text-warn mt-3">AlphaFold models are computational predictions. Low-confidence regions may be disordered or wrong.</p>}
          {data && (
            <p className="text-xs text-muted mt-3">
              Source: <a href={data.source.url} target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">{data.source.name}</a>. Rendered with 3Dmol.js.
            </p>
          )}
        </Panel>
        <Panel>
          <PanelTitle>Try</PanelTitle>
          <ul className="text-[13.5px] space-y-1.5">
            {[["1TUP", "p53 tumour suppressor bound to DNA"], ["1HHO", "Haemoglobin (oxy form)"], ["6VXX", "SARS-CoV-2 spike glycoprotein"], ["4HHB", "Haemoglobin (deoxy form)"], ["1EMA", "Green fluorescent protein"]].map(([id, l]) => (
              <li key={id}>
                <button className="text-soft hover:text-cyan text-left" onClick={() => { setPdbInput(id); setReq({ kind: "pdb", id }); }}>
                  <Ident>{id}</Ident> {l}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </aside>
    </div>
  );
}

function MoleculeTab() {
  const [name, setName] = useState("caffeine");
  const [q, setQ] = useState("caffeine");
  const { data, error, loading, reload } = useApi<{ cid: number; formula?: string; weight?: string; iupac?: string; smiles?: string; conformer: "3d" | "2d"; sdf: string; source: { name: string; url: string } }>("molecules", { name: q });
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div>
        <form className="flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setQ(name.trim()); }}>
          <div className="flex-1">
            <Input aria-label="Compound name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Compound name, e.g. aspirin, dopamine, ATP" />
          </div>
          <Button type="submit" variant="primary">Load molecule</Button>
        </form>
        {loading && <LoadingBlock label="Retrieving PubChem structure" lines={4} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && !loading && <MolViewer key={data.cid} data={data.sdf} format="sdf" kind="small" />}
      </div>
      <aside>
        <Panel>
          <PanelTitle aside={data ? <Experimental>{data.conformer === "3d" ? "Computed 3D conformer" : "2D layout only"}</Experimental> : undefined}>{q}</PanelTitle>
          {data && (
            <dl className="text-[13.5px] space-y-2">
              <div><dt className="text-xs text-muted">Formula</dt><dd>{data.formula}</dd></div>
              <div><dt className="text-xs text-muted">Molecular weight</dt><dd>{data.weight} g/mol</dd></div>
              <div><dt className="text-xs text-muted">IUPAC name</dt><dd className="break-words">{data.iupac}</dd></div>
              <div><dt className="text-xs text-muted">SMILES</dt><dd className="font-mono text-[11.5px] break-all">{data.smiles}</dd></div>
            </dl>
          )}
          <p className="text-xs text-muted mt-3">PubChem 3D conformers are computed models of a low-energy shape, not crystal structures. {data && <>Source: <a href={data.source.url} target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">{data.source.name}</a>.</>}</p>
        </Panel>
      </aside>
    </div>
  );
}

function PathwayTab({ initial }: { initial: string | null }) {
  const [q, setQ] = useState(initial ? "" : "apoptosis");
  const [query, setQuery] = useState(initial ? "" : "apoptosis");
  const [selected, setSelected] = useState<string | null>(initial);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => setImgFailed(false), [selected]);
  const { data, error, loading } = useApi<{ results: { id: string; name: string; summary?: string; url: string; diagramUrl: string }[] }>(query ? "pathways" : null, { q: query });
  const sel = data?.results.find((r) => r.id === selected);
  const diagram = selected ? `https://reactome.org/ContentService/exporter/diagram/${selected}.png?quality=7&diagramProfile=Modern` : null;
  return (
    <div className="grid xl:grid-cols-[320px_minmax(0,1fr)] gap-6">
      <aside>
        <form onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }} className="flex gap-2 mb-3">
          <div className="flex-1"><Input aria-label="Search pathways" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. glycolysis, insulin, TP53" /></div>
          <Button type="submit">Search</Button>
        </form>
        {loading && <LoadingBlock lines={5} label="Searching Reactome" />}
        {error && <ErrorState error={error} compact />}
        <ul className="space-y-1">
          {data?.results.map((r) => (
            <li key={r.id}>
              <button onClick={() => setSelected(r.id)} className={cx("w-full text-left rounded-lg px-3 py-2 text-[13.5px]", selected === r.id ? "bg-cyan/10 text-white" : "text-soft/85 hover:bg-white/5")}>
                {r.name}
                <span className="block font-mono text-[11px] text-muted">{r.id}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div>
        {diagram ? (
          <Panel>
            <PanelTitle aside={<Experimental>Curated pathway diagram</Experimental>}>{sel?.name ?? selected}</PanelTitle>
            {sel?.summary && <p className="text-[14px] text-soft/85 mb-4 reading">{sel.summary}…</p>}
            <div className="rounded-xl bg-white overflow-auto max-h-[620px]">
              {imgFailed ? (
                <p className="p-6 text-sm text-navy">Reactome did not return the diagram image (the service may be busy). Open the pathway on Reactome using the link below.</p>
              ) : (
                <img src={diagram} alt={`Reactome pathway diagram for ${sel?.name ?? selected}`} className="max-w-none" loading="lazy" onError={() => setImgFailed(true)} />
              )}
            </div>
            <p className="text-xs text-muted mt-3">
              Diagram from the <a href={`https://reactome.org/content/detail/${selected}`} target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">Reactome Pathway Knowledgebase ({selected})</a>, a peer-reviewed, manually curated resource (CC BY 4.0). Open Reactome for the interactive version with evidence for each reaction.
            </p>
          </Panel>
        ) : (
          <Empty title="Choose a pathway to view its curated diagram." />
        )}
      </div>
    </div>
  );
}

function ProcessTab() {
  const [phase, setPhase] = useState(0);
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
      <div className="rounded-2xl border border-line bg-navy sci-grid p-4">
        <MitosisDiagram phase={phase} />
        <div className="flex items-center justify-between mt-3">
          <Button onClick={() => setPhase((p) => Math.max(0, p - 1))} disabled={phase === 0}>Previous phase</Button>
          <div className="flex gap-1.5" role="tablist" aria-label="Mitosis phases">
            {PHASES.map((p, i) => (
              <button key={p.name} role="tab" aria-selected={phase === i} aria-label={p.name} onClick={() => setPhase(i)} className={cx("h-2.5 w-8 rounded-full", i === phase ? "bg-cyan" : "bg-white/15 hover:bg-white/30")} />
            ))}
          </div>
          <Button onClick={() => setPhase((p) => Math.min(PHASES.length - 1, p + 1))} disabled={phase === PHASES.length - 1}>Next phase</Button>
        </div>
      </div>
      <Panel>
        <PanelTitle aside={<Illustrative />}>Mitosis: {PHASES[phase].name}</PanelTitle>
        <p className="text-[14.5px] text-soft/90" aria-live="polite">{PHASES[phase].text}</p>
        <p className="text-xs text-muted mt-4">Two chromosome pairs are shown (cyan and violet); human cells have 23 pairs. Each bar is one chromatid.</p>
        <a href="/library/?topic=cell-cycle" className="inline-block mt-3 text-sm text-cyan hover:underline">Read about the cell cycle in the library</a>
      </Panel>
    </div>
  );
}

function Lab() {
  const sp = useSearchParams();
  const pdb = sp.get("pdb");
  const af = sp.get("alphafold");
  const pathway = sp.get("pathway");
  const initialTab = (sp.get("tab") as Tab | null) ?? (pdb || af ? "protein" : pathway ? "pathway" : "dna");
  const [tab, setTab] = useState<Tab>(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);
  return (
    <>
      <PageHeader
        title="Scientific visual lab"
        description="Interactive models for learning, alongside real structures from the Protein Data Bank, AlphaFold, PubChem and Reactome. Every view says whether it shows experimental data or an illustration."
      />
      <Tabs
        label="Visualisation"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "dna", label: "DNA double helix" },
          { value: "cell", label: "Cell structure" },
          { value: "neuron", label: "Neuron" },
          { value: "protein", label: "Protein structures" },
          { value: "molecule", label: "Molecules" },
          { value: "pathway", label: "Biological pathways" },
          { value: "process", label: "Cellular processes" },
        ]}
      />
      <div className="mt-6">
        {tab === "dna" && <DnaTab />}
        {tab === "cell" && <CellTab />}
        {tab === "neuron" && <NeuronTab />}
        {tab === "protein" && <ProteinTab initialPdb={pdb} initialAf={af} />}
        {tab === "molecule" && <MoleculeTab />}
        {tab === "pathway" && <PathwayTab initial={pathway} />}
        {tab === "process" && <ProcessTab />}
      </div>
    </>
  );
}

export default function VisualLabPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Lab />
    </Suspense>
  );
}
