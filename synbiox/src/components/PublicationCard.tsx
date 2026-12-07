"use client";
import { useState } from "react";
import { Bookmark, BookmarkCheck, ExternalLink, GitCompare, Sparkles } from "lucide-react";
import type { Publication } from "@/lib/types";
import { useWorkspace, ws } from "@/lib/workspace";
import { Chip, cx, Ident } from "./ui";

export function authorsShort(p: Publication, n = 4) {
  if (!p.authors.length) return p.authorString || "Authors not listed";
  return p.authors.length > n ? `${p.authors.slice(0, n).join(", ")} et al.` : p.authors.join(", ");
}

export function paperHref(p: Publication) {
  return `/research/paper/?id=${encodeURIComponent(p.id)}`;
}

export function PublicationCard({ p, compact = false, highlight }: { p: Publication; compact?: boolean; highlight?: string }) {
  const w = useWorkspace();
  const saved = ws.isSaved(w, p.id);
  const inCompare = w.compare.some((x) => x.id === p.id);
  const [open, setOpen] = useState(false);
  const abs = p.abstract ?? "";
  void highlight;
  return (
    <article className="group rounded-2xl border border-line/80 bg-deep/55 hover:border-line p-5 transition-colors">
      <div className="flex flex-wrap items-center gap-2 mb-2 text-xs text-muted">
        <Chip tone={p.source === "PPR" ? "warn" : "neutral"}>{p.source === "PPR" ? "Preprint (not peer reviewed)" : p.sourceLabel}</Chip>
        {p.pubTypes.slice(0, 2).map((t) => (
          <Chip key={t}>{t}</Chip>
        ))}
        {p.isOpenAccess && <Chip tone="ok">Open access</Chip>}
        {typeof p.citedByCount === "number" && p.citedByCount > 0 && <span>Cited by {p.citedByCount.toLocaleString("en")}</span>}
      </div>
      <h3 className="text-[16.5px] leading-snug text-white font-medium">
        <a href={paperHref(p)} className="hover:text-cyan transition-colors">
          {p.title}
        </a>
      </h3>
      <p className="text-[13.5px] text-soft/70 mt-1.5">{authorsShort(p)}</p>
      <p className="text-[13px] text-muted mt-0.5">
        {[p.journal, p.pubDate ?? p.pubYear].filter(Boolean).join(", ")}
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
        {p.doi && <Ident href={`https://doi.org/${p.doi}`}>DOI {p.doi}</Ident>}
        {p.pmid && <Ident href={`https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`}>PMID {p.pmid}</Ident>}
        {p.pmcid && <Ident href={`https://pmc.ncbi.nlm.nih.gov/articles/${p.pmcid}/`}>{p.pmcid}</Ident>}
      </div>
      {!compact && (
        <div className="mt-3">
          {abs ? (
            <>
              <p className={cx("font-serif text-[15px] leading-relaxed text-soft/85", !open && "line-clamp-3")}>{abs}</p>
              {abs.length > 280 && (
                <button onClick={() => setOpen(!open)} className="text-[13px] text-cyan mt-1 hover:underline" aria-expanded={open}>
                  {open ? "Show less" : "Read full abstract"}
                </button>
              )}
            </>
          ) : (
            <p className="text-[13px] text-muted italic">No abstract available in this record.</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 mt-4">
        <button
          onClick={() => ws.toggleSave(p)}
          className={cx("inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] border transition-colors", saved ? "border-cyan/40 text-cyan bg-cyan/8" : "border-line text-soft/80 hover:text-white")}
          aria-pressed={saved}
        >
          {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
          {saved ? "Saved" : "Save"}
        </button>
        <button
          onClick={() => ws.toggleCompare(p)}
          disabled={!inCompare && w.compare.length >= 5}
          className={cx("inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] border transition-colors disabled:opacity-40", inCompare ? "border-cyan/40 text-cyan bg-cyan/8" : "border-line text-soft/80 hover:text-white")}
          aria-pressed={inCompare}
          title={!inCompare && w.compare.length >= 5 ? "You can compare up to 5 publications" : undefined}
        >
          <GitCompare size={15} />
          {inCompare ? "In comparison" : "Compare"}
        </button>
        <a href={paperHref(p)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] border border-violet/40 text-[#c4b2ff] hover:bg-violet/10">
          <Sparkles size={15} />
          Analyse
        </a>
        <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] text-muted hover:text-white">
          <ExternalLink size={14} />
          Original record
        </a>
      </div>
    </article>
  );
}

export function PublicationMini({ p }: { p: Publication }) {
  return (
    <li className="py-3 border-b border-line/60 last:border-0">
      <a href={paperHref(p)} className="text-[14.5px] text-soft hover:text-cyan leading-snug block">
        {p.title}
      </a>
      <p className="text-xs text-muted mt-1">
        {[authorsShort(p, 2), p.journal, p.pubYear].filter(Boolean).join(", ")}
        {p.source === "PPR" ? " (preprint)" : ""}
      </p>
    </li>
  );
}
