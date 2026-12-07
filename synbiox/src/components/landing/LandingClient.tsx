"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Activity, BookOpen, Box, Dna, FileText, FlaskConical, Globe, MessagesSquare, Network, Pill, Search } from "lucide-react";
import { Logo } from "../Logo";
import { useApi, useDebounced, useReducedMotion } from "@/lib/hooks";
import type { PubSearchResponse } from "@/lib/types";
import { formatDateTime } from "../ui";

const HeroScene = dynamic(() => import("../three/HeroScene"), { ssr: false, loading: () => <div className="absolute inset-0 grid place-items-center text-sm text-muted">Loading 3D model…</div> });

interface Stats { stats: { key: string; label: string; value: number | null; source: string; url: string }[]; retrievedAt: string }

function Nav() {
  return (
    <header className="fixed top-0 inset-x-0 z-50 border-b border-line/40 bg-navy/70 backdrop-blur-md">
      <nav className="mx-auto max-w-[1240px] px-5 h-16 flex items-center justify-between" aria-label="Main">
        <Link href="/" aria-label="SynBioX home"><Logo /></Link>
        <ul className="hidden md:flex items-center gap-7 text-[14px] text-soft/75">
          <li><a href="#platform" className="hover:text-white">Platform</a></li>
          <li><a href="#graph" className="hover:text-white">Knowledge graph</a></li>
          <li><a href="#how" className="hover:text-white">How it works</a></li>
          <li><a href="#faq" className="hover:text-white">FAQ</a></li>
        </ul>
        <a href="/dashboard/" className="h-9 px-4 inline-flex items-center rounded-lg bg-cyan text-navy text-sm font-medium hover:bg-[#5fe6ff]">Open SynBioX</a>
      </nav>
    </header>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const sceneY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 140]);
  const sceneScale = useTransform(scrollYProgress, [0, 1], [1, reduced ? 1 : 0.82]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -60]);
  return (
    <section ref={ref} className="relative min-h-[100svh] pt-16 overflow-hidden sci-grid">
      <div className="absolute inset-0 atmosphere opacity-90" aria-hidden />
      <div className="relative mx-auto max-w-[1240px] px-5 grid lg:grid-cols-[1.05fr_1fr] items-center min-h-[calc(100svh-4rem)] gap-6">
        <motion.div style={{ y: textY }} className="relative z-10 py-12">
          <motion.h1
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            className="font-serif text-[3.1rem] sm:text-[4rem] lg:text-[4.9rem] leading-[0.98] tracking-[-0.02em] text-white"
          >
            Explore the Connections Behind Life.
          </motion.h1>
          <motion.p initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35, duration: 0.8 }} className="mt-7 text-[1.15rem] leading-relaxed text-soft/80 max-w-[52ch]">
            An intelligent scientific platform connecting biomedical research, biological systems and discoveries into one interactive knowledge ecosystem.
          </motion.p>
          <motion.div initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.8 }} className="mt-9 flex flex-wrap gap-3">
            <a href="/dashboard/" className="h-12 px-6 inline-flex items-center rounded-xl bg-cyan text-navy font-medium hover:bg-[#5fe6ff] transition-colors">Explore SynBioX</a>
            <a href="#platform" className="h-12 px-6 inline-flex items-center rounded-xl border border-line text-soft hover:border-cyan/60 hover:text-white transition-colors">Discover the Platform</a>
          </motion.div>
        </motion.div>
        <motion.div style={{ y: sceneY, scale: sceneScale }} className="relative h-[52vh] lg:h-[78vh] -mx-5 lg:mx-0">
          <div className="absolute inset-0" aria-label="Interactive 3D DNA double helix. Drag to rotate." role="img">
            <HeroScene />
          </div>
          <p className="absolute bottom-3 right-5 text-[11.5px] text-muted text-right max-w-[30ch]">
            The first 30 coding bases of human <span className="font-mono text-soft/80">HBB</span> (β-globin), drawn with B-DNA proportions. Drag to rotate.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function compact(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} million` : n.toLocaleString("en");
}

function LiveStats() {
  const { data, error, loading } = useApi<Stats>("stats");
  return (
    <section aria-labelledby="stats-h" className="border-y border-line/60 bg-deep/40">
      <div className="mx-auto max-w-[1240px] px-5 py-12">
        <h2 id="stats-h" className="text-soft/80 text-[15px] mb-7">Live counts from the sources SynBioX searches, right now</h2>
        {loading && <div className="grid grid-cols-2 md:grid-cols-5 gap-6">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-14" />)}</div>}
        {error && <p className="text-sm text-muted">Live statistics are temporarily unavailable ({error.message}).</p>}
        {data && (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-5 gap-x-6 gap-y-8">
              {data.stats.map((s) => (
                <div key={s.key}>
                  <dd className="font-serif text-[2.1rem] leading-none text-white tabular-nums">{s.value === null ? "—" : compact(s.value)}</dd>
                  <dt className="text-[13px] text-muted mt-2 leading-snug">
                    {s.label}, via{" "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-soft/70 hover:text-cyan underline decoration-line underline-offset-2">{s.source}</a>
                  </dt>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted mt-6">Retrieved {formatDateTime(data.retrievedAt)} and refreshed every few hours.</p>
          </>
        )}
      </div>
    </section>
  );
}

const MODULES = [
  { icon: BookOpen, title: "Research explorer", text: "Search Europe PMC and PubMed by keyword, title, author, date, type and field. Read abstracts, save, compare and open the original record.", href: "/research/" },
  { icon: Activity, title: "Disease intelligence", text: "Ontology definitions, reviewed MedlinePlus summaries, clinical features, gene associations with evidence scores, drugs, research and trials.", href: "/diseases/" },
  { icon: Dna, title: "Genes and proteins", text: "NCBI Gene, Ensembl and UniProt records: function, location, processes, pathways, structures and disease links. Missing annotations stay missing.", href: "/genes/" },
  { icon: Pill, title: "Drug intelligence", text: "FDA labels and approvals, FAERS adverse-event reports with the caveats they need, and ChEMBL mechanisms of action.", href: "/drugs/" },
  { icon: FlaskConical, title: "Clinical trials", text: "Search and compare ClinicalTrials.gov studies by condition, intervention, location, status and phase.", href: "/trials/" },
  { icon: MessagesSquare, title: "AI research analyst and assistant", text: "Gemini explains papers in beginner or research mode, compares studies, and answers questions from your PDFs with linked citations.", href: "/assistant/" },
  { icon: Globe, title: "Global observatory", text: "WHO health indicators on an interactive world map, and where biomedical research is published.", href: "/observatory/" },
  { icon: Box, title: "Visual lab", text: "Real protein structures from the PDB and AlphaFold, PubChem molecules, Reactome pathways, and labelled teaching models.", href: "/visual-lab/" },
  { icon: FileText, title: "Reports and workspace", text: "Save research into collections and turn it into branded PDF or Word reports with full references.", href: "/reports/" },
];

function Platform() {
  return (
    <section id="platform" className="mx-auto max-w-[1240px] px-5 py-24 scroll-mt-16">
      <div className="max-w-3xl">
        <h2 className="font-serif text-[2.4rem] md:text-[3rem] leading-[1.05] text-white">One place to follow a question across the evidence.</h2>
        <p className="text-soft/75 mt-5 text-[1.05rem] leading-relaxed max-w-[62ch]">
          Biomedical knowledge is scattered across literature databases, gene and protein records, drug labels and trial registries. SynBioX queries those sources directly, links what they say about each other, and shows you where every fact came from. It is built for learning and research, not for diagnosis or treatment decisions.
        </p>
      </div>
      <ul className="mt-14 grid md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10">
        {MODULES.map((m) => (
          <li key={m.title}>
            <a href={m.href} className="group block">
              <m.icon size={20} className="text-cyan" aria-hidden />
              <h3 className="text-white text-[17px] mt-3 group-hover:text-cyan transition-colors">{m.title}</h3>
              <p className="text-[14.5px] text-soft/70 mt-1.5 leading-relaxed">{m.text}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ResearchPreview() {
  const [q, setQ] = useState("mRNA vaccine durability");
  const dq = useDebounced(q.trim(), 500);
  const { data, loading, error } = useApi<PubSearchResponse>(dq.length > 2 ? "publications/search" : null, { q: dq, pageSize: 5, sort: "relevance" });
  return (
    <section className="border-t border-line/60 bg-deep/30">
      <div className="mx-auto max-w-[1240px] px-5 py-24 grid lg:grid-cols-[0.9fr_1.1fr] gap-12">
        <div>
          <h2 className="font-serif text-[2.2rem] md:text-[2.6rem] leading-[1.08] text-white">Search the literature from here.</h2>
          <p className="text-soft/75 mt-4 max-w-[52ch] leading-relaxed">This preview queries Europe PMC live. In the research explorer you can filter by date, field and publication type, then save, compare or analyse any result.</p>
          <a href={`/research/?q=${encodeURIComponent(q)}`} className="inline-block mt-6 text-cyan hover:underline">Open these results in the research explorer</a>
        </div>
        <div>
          <div className="relative">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Try a literature search" className="w-full h-13 py-3.5 rounded-xl bg-navy border border-line pl-11 pr-4 text-[15px] focus:border-cyan/70 outline-none" />
          </div>
          <div className="mt-4 min-h-[300px]" aria-live="polite">
            {loading && <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-12" />)}</div>}
            {error && <p className="text-sm text-muted">{error.message}</p>}
            {data && !loading && (
              <>
                <p className="text-xs text-muted mb-2">{data.total.toLocaleString("en")} publications in Europe PMC</p>
                <ul className="divide-y divide-line/60">
                  {data.results.map((p) => (
                    <li key={p.id} className="py-3">
                      <a href={`/research/paper/?id=${encodeURIComponent(p.id)}`} className="text-[15px] text-soft hover:text-cyan leading-snug">{p.title}</a>
                      <p className="text-xs text-muted mt-1">{[p.authors[0] ? `${p.authors[0]}${p.authors.length > 1 ? " et al." : ""}` : "", p.journal, p.pubYear].filter(Boolean).join(", ")}{p.source === "PPR" ? " (preprint)" : ""}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// Example relationships taken from Open Targets / ChEMBL records (checked during development; the live graph re-retrieves them).
const G_NODES = [
  { id: "asthma", x: 120, y: 170, label: "Asthma", type: "Disease", color: "#ff7a90" },
  { id: "il4r", x: 330, y: 95, label: "IL4R", type: "Gene", color: "#00d5ff" },
  { id: "flg", x: 320, y: 255, label: "FLG", type: "Gene", color: "#00d5ff" },
  { id: "dup", x: 545, y: 70, label: "Dupilumab", type: "Drug", color: "#ffb547" },
  { id: "p24394", x: 540, y: 170, label: "P24394", type: "Protein", color: "#5b8cff" },
  { id: "proc", x: 560, y: 285, label: "Cytokine-mediated signalling", type: "Process", color: "#e879f9" },
];
const G_EDGES: [string, string, string][] = [
  ["asthma", "il4r", "association 0.75"],
  ["asthma", "flg", "association 0.75"],
  ["dup", "il4r", "antagonist"],
  ["dup", "asthma", "approved indication"],
  ["il4r", "p24394", "encodes"],
  ["il4r", "proc", "GO annotation"],
];

function GraphPreview() {
  const reduced = useReducedMotion();
  const pos = Object.fromEntries(G_NODES.map((n) => [n.id, n]));
  return (
    <section id="graph" className="mx-auto max-w-[1240px] px-5 py-24 scroll-mt-16 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
      <div className="rounded-2xl border border-line bg-navy sci-grid p-4">
        <svg viewBox="0 0 680 340" className="w-full h-auto" role="img" aria-label="Example knowledge graph: asthma is associated with the genes IL4R and FLG; dupilumab targets IL4R and is approved for asthma; IL4R encodes UniProt protein P24394 and is annotated to cytokine signalling.">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#3c5584" />
            </marker>
          </defs>
          {G_EDGES.map(([a, b, l], i) => {
            const A = pos[a];
            const B = pos[b];
            return (
              <g key={i}>
                <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#2a3d63" strokeWidth={1.5} markerEnd="url(#arr)" />
                <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#00D5FF" strokeWidth={1.5} strokeDasharray="4 14" strokeOpacity={0.8}>
                  {!reduced && <animate attributeName="stroke-dashoffset" from="36" to="0" dur={`${2 + i * 0.3}s`} repeatCount="indefinite" />}
                </line>
                <text x={(A.x + B.x) / 2} y={(A.y + B.y) / 2 - 6} fill="#8793A8" fontSize={10.5} textAnchor="middle">{l}</text>
              </g>
            );
          })}
          {G_NODES.map((n) => (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={n.id === "asthma" ? 17 : 12} fill={n.color} stroke="#080D1B" strokeWidth={3} />
              <text x={n.x} y={n.y + (n.id === "asthma" ? 34 : 28)} fill="#F4F7FC" fontSize={12.5} textAnchor="middle">{n.label}</text>
              <text x={n.x} y={n.y + (n.id === "asthma" ? 48 : 42)} fill="#8793A8" fontSize={10} textAnchor="middle">{n.type}</text>
            </g>
          ))}
        </svg>
      </div>
      <div>
        <h2 className="font-serif text-[2.2rem] md:text-[2.6rem] leading-[1.08] text-white">Every connection shows its evidence.</h2>
        <p className="text-soft/75 mt-4 leading-relaxed max-w-[52ch]">
          The knowledge graph links diseases, genes, proteins, drugs, biological processes, pathways, trials and publications, but only where a source record says so. Select any line to see the association score, curation or registry entry behind it, and a link to the record.
        </p>
        <p className="text-sm text-muted mt-4">Example drawn from Open Targets, ChEMBL and UniProt records. Scores summarise evidence strength and do not prove causation.</p>
        <a href="/graph/?type=disease&ref=MONDO_0004979" className="inline-flex items-center gap-2 mt-7 h-11 px-5 rounded-xl bg-cyan text-navy font-medium hover:bg-[#5fe6ff]">
          <Network size={17} /> Explore the asthma graph
        </a>
      </div>
    </section>
  );
}

const STEPS = [
  { t: "Ask or search", d: "Start from a disease, gene, drug, trial, paper or plain-language question." },
  { t: "SynBioX retrieves the records", d: "Our Cloudflare backend queries Europe PMC, NCBI, UniProt, Ensembl, Open Targets, ClinicalTrials.gov, openFDA and WHO, and caches results with timestamps." },
  { t: "Connect and explain", d: "Relationships are linked with their evidence. Gemini explains papers and answers questions using only the retrieved text, with citations you can check." },
  { t: "Save and share", d: "Keep research in your browser workspace and export PDF, Word or CSV reports with full references." },
];

function How() {
  return (
    <section id="how" className="border-t border-line/60 bg-deep/30 scroll-mt-16">
      <div className="mx-auto max-w-[1240px] px-5 py-24">
        <h2 className="font-serif text-[2.2rem] md:text-[2.6rem] leading-[1.08] text-white max-w-2xl">How SynBioX works</h2>
        <ol className="mt-12 grid md:grid-cols-4 gap-8">
          {STEPS.map((s, i) => (
            <li key={s.t} className="relative pl-0">
              <span className="font-serif text-[2.6rem] leading-none text-cyan/80">{i + 1}</span>
              <h3 className="text-white text-[16.5px] mt-3">{s.t}</h3>
              <p className="text-[14px] text-soft/70 mt-2 leading-relaxed">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const FAQS: [string, string][] = [
  ["Where does the data come from?", "Directly from public scientific services: Europe PMC and NCBI PubMed for literature; NCBI Gene, Ensembl and UniProt for genes and proteins; Open Targets Platform (with ChEMBL, Gene Ontology and Reactome) for associations and mechanisms; ClinicalTrials.gov; openFDA; WHO's Global Health Observatory; the RCSB PDB, AlphaFold DB, PubChem and Reactome for structures and pathways. Each page names its sources and when they were retrieved."],
  ["Can SynBioX diagnose a condition or recommend a treatment?", "No. SynBioX is for scientific education and research. It does not give personal medical advice, and nothing on it should be used to make diagnosis or treatment decisions. Talk to a qualified clinician about personal health questions."],
  ["How does the AI avoid making things up?", "The Gemini-powered analyst and assistant receive only the retrieved publication text or your document passages, are instructed to separate findings from interpretation and to state uncertainty, and every citation is checked on the server against the material that was actually retrieved. Unmatched citations are removed. AI output is always marked in violet. It can still be wrong, so verify important points in the original source."],
  ["Do I need an account?", "No. Your saved research, collections and history live in this browser's local storage. They do not sync across devices; use the workspace export to keep a copy."],
  ["What happens to documents I upload?", "PDF, DOCX and TXT files up to 10 MB are checked, their text is extracted on the server (files are never executed), and the passages are stored for 7 days so the assistant can answer questions about them. You can delete a document at any time."],
  ["Why do some genes or diseases show missing information?", "SynBioX shows only what the source databases provide. If a record has no structural data, no consumer summary or no disease associations, the page says so instead of filling the gap."],
];

function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-[900px] px-5 py-24 scroll-mt-16">
      <h2 className="font-serif text-[2.2rem] md:text-[2.6rem] leading-[1.08] text-white">Questions</h2>
      <div className="mt-10 divide-y divide-line/70 border-y border-line/70">
        {FAQS.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="cursor-pointer list-none flex items-start justify-between gap-4 text-[16.5px] text-white">
              {q}
              <span className="text-cyan text-xl leading-none transition-transform group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="mt-3 text-soft/75 leading-relaxed max-w-[70ch]">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line/60 bg-navy">
      <div className="mx-auto max-w-[1240px] px-5 py-14 grid md:grid-cols-[1.3fr_1fr_1fr_1fr] gap-10 text-sm">
        <div>
          <Logo />
          <p className="text-muted mt-4 max-w-[36ch]">Where Science Connects. A Rudra Labs product, built on open scientific data.</p>
          <p className="text-xs text-muted/80 mt-4 max-w-[40ch]">For scientific education and research. Not intended for diagnosis or treatment decisions.</p>
        </div>
        <div>
          <h3 className="text-white mb-3">Explore</h3>
          <ul className="space-y-2 text-soft/70">
            <li><a href="/research/" className="hover:text-cyan">Research explorer</a></li>
            <li><a href="/diseases/" className="hover:text-cyan">Diseases</a></li>
            <li><a href="/genes/" className="hover:text-cyan">Genes and proteins</a></li>
            <li><a href="/drugs/" className="hover:text-cyan">Drugs</a></li>
            <li><a href="/trials/" className="hover:text-cyan">Clinical trials</a></li>
          </ul>
        </div>
        <div>
          <h3 className="text-white mb-3">Learn and analyse</h3>
          <ul className="space-y-2 text-soft/70">
            <li><a href="/graph/" className="hover:text-cyan">Knowledge graph</a></li>
            <li><a href="/assistant/" className="hover:text-cyan">AI research assistant</a></li>
            <li><a href="/library/" className="hover:text-cyan">Knowledge library</a></li>
            <li><a href="/visual-lab/" className="hover:text-cyan">Visual lab</a></li>
            <li><a href="/observatory/" className="hover:text-cyan">Global observatory</a></li>
          </ul>
        </div>
        <div>
          <h3 className="text-white mb-3">Data sources</h3>
          <ul className="space-y-2 text-soft/70">
            <li><a href="https://europepmc.org" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">Europe PMC</a></li>
            <li><a href="https://www.ncbi.nlm.nih.gov" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">NCBI</a></li>
            <li><a href="https://www.uniprot.org" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">UniProt</a></li>
            <li><a href="https://platform.opentargets.org" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">Open Targets</a></li>
            <li><a href="https://clinicaltrials.gov" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov</a></li>
            <li><a href="https://open.fda.gov" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">openFDA</a></li>
            <li><a href="https://www.who.int/data/gho" className="hover:text-cyan" target="_blank" rel="noopener noreferrer">WHO GHO</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/50">
        <p className="mx-auto max-w-[1240px] px-5 py-5 text-xs text-muted">© {new Date().getFullYear()} Rudra Labs. SynBioX, project 15.</p>
      </div>
    </footer>
  );
}

export default function LandingClient() {
  return (
    <div className="bg-navy">
      <Nav />
      <main id="main">
        <Hero />
        <LiveStats />
        <Platform />
        <ResearchPreview />
        <GraphPreview />
        <How />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}
