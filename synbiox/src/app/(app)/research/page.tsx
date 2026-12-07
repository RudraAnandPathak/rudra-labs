"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { Button, Empty, ErrorState, Input, LoadingBlock, PageHeader, Select, SourceNote } from "@/components/ui";
import { PublicationCard } from "@/components/PublicationCard";
import { CompareTray } from "@/components/CompareTray";
import { useApi } from "@/lib/hooks";
import type { PubSearchResponse } from "@/lib/types";
import { ws } from "@/lib/workspace";

const CATEGORIES = [
  ["", "All categories"],
  ["oncology", "Oncology"],
  ["neuroscience", "Neuroscience"],
  ["immunology", "Immunology"],
  ["infectious", "Infectious disease"],
  ["cardiovascular", "Cardiovascular"],
  ["genetics", "Genetics & genomics"],
  ["metabolic", "Metabolism & endocrinology"],
  ["pharmacology", "Pharmacology"],
  ["microbiology", "Microbiology"],
  ["public_health", "Public health & epidemiology"],
];
const TYPES = [
  ["", "All publication types"],
  ["research", "Research article"],
  ["review", "Review"],
  ["systematic_review", "Systematic review"],
  ["meta_analysis", "Meta-analysis"],
  ["clinical_trial", "Clinical trial report"],
  ["case_report", "Case report"],
  ["preprint", "Preprint"],
];
const FIELDS = ["q", "title", "author", "from", "to", "type", "category", "sort", "provider", "oa"] as const;
type Form = Record<(typeof FIELDS)[number], string>;

function Explorer() {
  const sp = useSearchParams();
  const router = useRouter();
  const spKey = sp.toString();
  const initial = useMemo(() => { const s = new URLSearchParams(spKey); return Object.fromEntries(FIELDS.map((f) => [f, s.get(f) ?? ""])) as Form; }, [spKey]);
  const [form, setForm] = useState<Form>(initial);
  const [showFilters, setShowFilters] = useState(() => FIELDS.slice(1).some((f) => f !== "sort" && f !== "provider" && !!initial[f]));
  const [cursors, setCursors] = useState<string[]>(["*"]);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setForm(initial);
    setCursors(["*"]);
    setPage(1);
  }, [initial]);

  const active = !!(initial.q || initial.title || initial.author);
  const provider = initial.provider === "pubmed" ? "pubmed" : "europepmc";
  const params = {
    ...initial,
    provider,
    pageSize: 10,
    ...(provider === "pubmed" ? { page } : { cursor: cursors[page - 1] }),
  };
  const { data, error, loading, reload } = useApi<PubSearchResponse>(active ? "publications/search" : null, params);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const f of FIELDS) if (form[f]) q.set(f, form[f]);
    const href = `/research/?${q.toString()}`;
    ws.search("Research", [form.q, form.title && `title: ${form.title}`, form.author && `author: ${form.author}`].filter(Boolean).join(", "), href);
    router.replace(href);
  }
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const totalPages = data ? Math.ceil(data.total / 10) : 0;
  const hasNext = provider === "pubmed" ? !!data?.hasMore : !!data?.nextCursor;

  function next() {
    if (!data) return;
    if (provider === "europepmc" && data.nextCursor) setCursors((c) => [...c.slice(0, page), data.nextCursor!]);
    setPage((p) => p + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function prev() {
    setPage((p) => Math.max(1, p - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Research explorer"
        description="Search millions of biomedical publications from Europe PMC (including PubMed, PubMed Central and preprints), or query PubMed directly."
      />
      <form onSubmit={submit} className="glass rounded-2xl p-4 md:p-5 mb-6" role="search" aria-label="Search publications">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <Input aria-label="Keywords" placeholder="Keywords, e.g. prime editing sickle cell" value={form.q} onChange={set("q")} autoFocus={!active} />
          </div>
          <Select aria-label="Data source" value={form.provider || "europepmc"} onChange={set("provider")} className="md:w-44">
            <option value="europepmc">Europe PMC</option>
            <option value="pubmed">PubMed (NCBI)</option>
          </Select>
          <Button type="submit" variant="primary" className="md:w-32">
            <Search size={16} /> Search
          </Button>
        </div>
        <button type="button" onClick={() => setShowFilters(!showFilters)} className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-soft" aria-expanded={showFilters}>
          <SlidersHorizontal size={14} /> {showFilters ? "Hide filters" : "Title, author, date and type filters"}
        </button>
        {showFilters && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            <Input label="Title contains" value={form.title} onChange={set("title")} placeholder="e.g. base editing" />
            <Input label="Author" value={form.author} onChange={set("author")} placeholder="e.g. Doudna JA" />
            <Input label="Published from" type="date" value={form.from} onChange={set("from")} />
            <Input label="Published to" type="date" value={form.to} onChange={set("to")} />
            <Select label="Publication type" value={form.type} onChange={set("type")}>
              {TYPES.map(([v, l]) => (
                <option key={v} value={v} disabled={provider === "pubmed" && v === "preprint"}>
                  {l}
                </option>
              ))}
            </Select>
            <Select label="Research category" value={form.category} onChange={set("category")} disabled={form.provider === "pubmed"}>
              {CATEGORIES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Select label="Sort by" value={form.sort || "relevance"} onChange={set("sort")}>
              <option value="relevance">Relevance</option>
              <option value="date">Newest first</option>
              <option value="cited" disabled={form.provider === "pubmed"}>
                Most cited
              </option>
            </Select>
            <label className="flex items-center gap-2 text-sm text-soft/85 mt-6">
              <input type="checkbox" checked={form.oa === "1"} onChange={(e) => setForm({ ...form, oa: e.target.checked ? "1" : "" })} className="accent-cyan h-4 w-4" disabled={form.provider === "pubmed"} />
              Open access only
            </label>
            {form.provider === "pubmed" && <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">Categories, open-access filter and citation sort are Europe PMC features.</p>}
          </div>
        )}
      </form>

      {!active && (
        <Empty title="Start with a topic, a title or an author.">
          Try <a className="text-cyan hover:underline" href="/research/?q=prime%20editing&sort=date">prime editing</a>,{" "}
          <a className="text-cyan hover:underline" href="/research/?q=gut%20microbiome%20depression&type=systematic_review">gut microbiome and depression (systematic reviews)</a> or{" "}
          <a className="text-cyan hover:underline" href="/research/?author=Karik%C3%B3%20K">author Karikó K</a>.
        </Empty>
      )}

      {active && (
        <div aria-live="polite">
          {loading && <LoadingBlock label={`Searching ${provider === "pubmed" ? "PubMed" : "Europe PMC"}`} lines={8} />}
          {error && <ErrorState error={error} onRetry={reload} />}
          {data && !loading && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <p className="text-sm text-soft/85">
                  <span className="text-white font-medium tabular-nums">{data.total.toLocaleString("en")}</span> publications
                  {data.total > 0 && (
                    <span className="text-muted">
                      {" "}
                      showing page {page}
                      {totalPages ? ` of ${totalPages.toLocaleString("en")}` : ""}
                    </span>
                  )}
                </p>
                <details className="text-xs text-muted max-w-full">
                  <summary className="cursor-pointer hover:text-soft">Query sent</summary>
                  <code className="block mt-1 font-mono text-[11px] break-all text-soft/70">{data.query}</code>
                </details>
              </div>
              {data.results.length === 0 ? (
                <Empty title="No publications matched.">Remove a filter or try broader keywords.</Empty>
              ) : (
                <div className="flex flex-col gap-3">
                  {data.results.map((p) => (
                    <PublicationCard key={p.id} p={p} />
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between mt-6">
                <Button onClick={prev} disabled={page === 1}>
                  <ChevronLeft size={16} /> Previous
                </Button>
                <span className="text-sm text-muted tabular-nums">Page {page}</span>
                <Button onClick={next} disabled={!hasNext}>
                  Next <ChevronRight size={16} />
                </Button>
              </div>
              <div className="mt-5">
                <SourceNote sources={[data.source]} retrievedAt={data.retrievedAt} />
              </div>
            </>
          )}
        </div>
      )}
      <CompareTray />
    </>
  );
}

export default function ResearchPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Explorer />
    </Suspense>
  );
}
