"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Chip, cx, Empty, ErrorState, LoadingBlock, PageHeader, Panel, PanelTitle } from "@/components/ui";
import { PublicationMini } from "@/components/PublicationCard";
import { useApi } from "@/lib/hooks";
import { CATEGORIES, TOPICS, topicBySlug, type Category } from "@/lib/library";
import type { Publication } from "@/lib/types";

const GLOSSARY: [string, string][] = [
  ["Allele", "One of the alternative versions of a gene or DNA sequence at a given position."],
  ["Antigen", "A molecule recognised by antibodies or T-cell receptors."],
  ["Biomarker", "A measurable indicator of a biological state, such as a blood protein level."],
  ["Cohort study", "An observational study that follows a defined group over time to see who develops an outcome."],
  ["Confounder", "A factor linked to both an exposure and an outcome that can create a misleading association."],
  ["Cytokine", "A small signalling protein that coordinates immune and inflammatory responses."],
  ["Effect size", "The magnitude of a difference or association, independent of sample size."],
  ["Exon", "A part of a gene that remains in the mature RNA after splicing."],
  ["Genotype", "The genetic makeup of an individual at one or more positions."],
  ["Hazard ratio", "The ratio of event rates over time between two groups; 1 means no difference."],
  ["Heterozygous", "Carrying two different alleles of a gene."],
  ["In vitro", "Performed outside a living organism, for example in cultured cells."],
  ["In vivo", "Performed in a living organism."],
  ["Intron", "A non-coding segment of a gene removed from RNA by splicing."],
  ["Knockout", "An organism or cell line in which a gene has been inactivated."],
  ["Ligand", "A molecule that binds specifically to a receptor or protein."],
  ["Meta-analysis", "A statistical combination of results from multiple studies."],
  ["Odds ratio", "The odds of an outcome in one group divided by the odds in another."],
  ["Pathogen", "An organism or agent that can cause disease."],
  ["Phenotype", "Observable characteristics resulting from genotype and environment."],
  ["Placebo", "An inactive treatment used as a comparison in trials."],
  ["Preprint", "A manuscript shared publicly before peer review."],
  ["Promoter", "A DNA region where transcription of a gene begins."],
  ["Randomisation", "Assigning participants to groups by chance to balance confounders."],
  ["Receptor", "A protein that binds a signalling molecule and triggers a cellular response."],
  ["Sensitivity", "The proportion of true positives a test correctly identifies."],
  ["Specificity", "The proportion of true negatives a test correctly identifies."],
  ["Transcription factor", "A protein that binds DNA to control the rate of transcription."],
];

function TopicView({ slug }: { slug: string }) {
  const t = topicBySlug(slug);
  const { data, error, loading, reload } = useApi<{ total: number; results: Publication[] }>(t ? "publications/related" : null, { term: t?.researchQuery ?? "", size: 6 });
  if (!t) return <Empty title="Topic not found."><a className="text-cyan" href="/library/">Back to the library</a></Empty>;
  return (
    <>
      <a href={`/library/?category=${encodeURIComponent(t.category)}`} className="text-sm text-muted hover:text-soft">{t.category}</a>
      <h1 className="font-serif text-[2.2rem] md:text-[2.7rem] leading-[1.1] text-white mt-2">{t.title}</h1>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-8 mt-6">
        <article>
          <p className="font-serif text-[1.25rem] leading-relaxed text-white/95 max-w-[62ch]">{t.definition}</p>
          <div className="mt-6 space-y-4">
            {t.explanation.map((p, i) => (
              <p key={i} className="reading text-soft/90">{p}</p>
            ))}
          </div>
          <h2 className="text-[16px] text-white mt-8 mb-2">Key points</h2>
          <ul className="list-disc pl-5 space-y-1 text-soft/90 marker:text-cyan">
            {t.keyPoints.map((k) => <li key={k}>{k}</li>)}
          </ul>
          <h2 className="text-[16px] text-white mt-8 mb-2">Related concepts</h2>
          <div className="flex flex-wrap gap-2">
            {t.related.map((r) => {
              const rt = topicBySlug(r);
              return rt ? (
                <a key={r} href={`/library/?topic=${r}`} className="rounded-full border border-line px-3 py-1 text-sm text-soft hover:border-cyan/60 hover:text-cyan">{rt.title}</a>
              ) : null;
            })}
          </div>
          <p className="text-xs text-muted mt-8">SynBioX editorial summary for education. It reflects textbook-level consensus; for specific claims, follow the research links.</p>
        </article>
        <aside className="flex flex-col gap-5">
          {t.visual && (
            <Panel>
              <PanelTitle>Visual explanation</PanelTitle>
              <a href={t.visual.href} className="text-cyan hover:underline">{t.visual.label}</a>
            </Panel>
          )}
          <Panel>
            <PanelTitle aside={<Chip tone="cyan">Live</Chip>}>Relevant research</PanelTitle>
            {loading && <LoadingBlock lines={4} label="Searching Europe PMC" />}
            {error && <ErrorState error={error} onRetry={reload} compact />}
            {data && (
              <>
                <ul>{data.results.map((p) => <PublicationMini key={p.id} p={p} />)}</ul>
                <a href={`/research/?q=${encodeURIComponent(t.researchQuery)}&type=review`} className="inline-block mt-3 text-sm text-cyan hover:underline">Find review articles on this topic</a>
              </>
            )}
          </Panel>
          <Panel>
            <PanelTitle>Go further</PanelTitle>
            <a href={`/assistant/`} className="text-sm text-cyan hover:underline">Ask the AI assistant a question about {t.title.toLowerCase()}</a>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function LibraryIndex() {
  const sp = useSearchParams();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "">((sp.get("category") as Category) || "");
  const needle = q.trim().toLowerCase();
  const topics = useMemo(
    () => TOPICS.filter((t) => (!cat || t.category === cat) && (!needle || `${t.title} ${t.definition} ${t.keyPoints.join(" ")}`.toLowerCase().includes(needle))),
    [cat, needle],
  );
  const terms = useMemo(() => GLOSSARY.filter(([k, v]) => !needle || `${k} ${v}`.toLowerCase().includes(needle)), [needle]);
  return (
    <>
      <PageHeader title="Biomedical knowledge library" description="Concise explanations of core concepts in molecular biology, genetics, immunology, neuroscience, cell biology, biochemistry, microbiology and research methods, each linked to live research." />
      <div className="relative max-w-2xl mb-4">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search concepts and terms, e.g. p-value, CRISPR, synapse" aria-label="Search the library" className="w-full h-12 rounded-xl bg-navy/70 border border-line pl-10 pr-3 text-[15px] focus:border-cyan/70 outline-none" />
      </div>
      <div className="flex flex-wrap gap-1.5 mb-8" role="group" aria-label="Filter by field">
        {(["", ...CATEGORIES] as (Category | "")[]).map((c) => (
          <button key={c || "all"} onClick={() => setCat(c)} aria-pressed={cat === c} className={cx("rounded-full border px-3 py-1 text-[13px]", cat === c ? "border-cyan bg-cyan/10 text-cyan" : "border-line text-soft/80 hover:text-white")}>
            {c || "All fields"}
          </button>
        ))}
      </div>
      {topics.length === 0 && terms.length === 0 && <Empty title="Nothing matched.">Try a broader word, or search the literature in the <a className="text-cyan" href={`/research/?q=${encodeURIComponent(q)}`}>research explorer</a>.</Empty>}
      {(cat ? [cat] : CATEGORIES).map((c) => {
        const list = topics.filter((t) => t.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="mb-10">
            <h2 className="font-serif text-2xl text-white mb-4">{c}</h2>
            <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-5">
              {list.map((t) => (
                <li key={t.slug}>
                  <a href={`/library/?topic=${t.slug}`} className="group block">
                    <span className="text-[15.5px] text-white group-hover:text-cyan">{t.title}</span>
                    <span className="block text-[13.5px] text-muted mt-1 line-clamp-2">{t.definition}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!cat && terms.length > 0 && (
        <section className="mb-6">
          <h2 className="font-serif text-2xl text-white mb-4">Scientific terminology</h2>
          <dl className="grid sm:grid-cols-2 gap-x-10 gap-y-3">
            {terms.map(([k, v]) => (
              <div key={k} className="border-b border-line/50 pb-3">
                <dt className="text-white text-[14.5px]">{k}</dt>
                <dd className="text-[13.5px] text-soft/80 mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}

function Library() {
  const topic = useSearchParams().get("topic");
  return topic ? <TopicView slug={topic} key={topic} /> : <LibraryIndex />;
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Library />
    </Suspense>
  );
}
