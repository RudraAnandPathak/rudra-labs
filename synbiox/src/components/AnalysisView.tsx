"use client";
import type { ReactNode } from "react";
import { AiLabel, Chip, formatDateTime } from "./ui";

export interface Analysis {
  summary?: string;
  objectives?: string[];
  methodology?: { design?: string; population?: string; methods?: string[] };
  keyFindings?: { finding: string; evidence?: string }[];
  authorInterpretations?: string[];
  statistics?: { item: string; explanation: string }[];
  limitations?: { limitation: string; basis?: string }[];
  terminology?: { term: string; definition: string }[];
  uncertainty?: string[];
  consensusNote?: string;
  beginnerExplanation?: string;
}

export interface AnalysisResponse {
  analysis: Analysis;
  mode: "beginner" | "research";
  model: string;
  inputCoverage: string;
  reference: { id: string; title: string; authors?: string; journal?: string; year?: string; doi?: string; url?: string };
  generatedAt: string;
  disclaimer: string;
}

const arr = <T,>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-4 border-t border-violet/15 first:border-t-0 first:pt-0">
      <h3 className="text-[15px] text-white font-medium mb-2">{title}</h3>
      {children}
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return <ul className="list-disc pl-5 space-y-1.5 marker:text-violet/70 text-[14.5px] text-soft/90">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

export function AnalysisView({ r }: { r: AnalysisResponse }) {
  const a = r.analysis ?? {};
  return (
    <div className="ai-surface rounded-r-2xl p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <AiLabel model={r.model} />
        <Chip tone="violet">{r.mode === "beginner" ? "Beginner mode" : "Research mode"}</Chip>
        <Chip>{r.inputCoverage === "abstract_only" ? "Based on abstract only" : "Based on abstract and supplied excerpt"}</Chip>
        <span className="text-xs text-muted">{formatDateTime(r.generatedAt)}</span>
      </div>
      {a.beginnerExplanation && r.mode === "research" && (
        <p className="text-sm text-soft/80 mb-4">
          <span className="text-[#b9a3ff]">In plain terms: </span>
          {a.beginnerExplanation}
        </p>
      )}
      {a.summary && (
        <Section title="Summary">
          <p className="reading text-soft">{a.summary}</p>
        </Section>
      )}
      {arr(a.objectives).length > 0 && (
        <Section title="Research objectives">
          <List items={arr(a.objectives)} />
        </Section>
      )}
      {a.methodology && (
        <Section title="Methodology">
          <dl className="grid sm:grid-cols-[140px_1fr] gap-x-4 gap-y-1.5 text-[14.5px]">
            <dt className="text-muted">Study design</dt>
            <dd className="text-soft/90">{a.methodology.design || "Not reported"}</dd>
            <dt className="text-muted">Population / sample</dt>
            <dd className="text-soft/90">{a.methodology.population || "Not reported"}</dd>
          </dl>
          {arr(a.methodology.methods).length > 0 && <div className="mt-2"><List items={arr(a.methodology.methods)} /></div>}
        </Section>
      )}
      {arr(a.keyFindings).length > 0 && (
        <Section title="Key findings reported by the study">
          <ul className="space-y-2.5">
            {arr(a.keyFindings).map((f, i) => (
              <li key={i} className="text-[14.5px]">
                <p className="text-soft">{f.finding}</p>
                {f.evidence && <p className="text-[13px] text-muted mt-0.5">Supporting result: {f.evidence}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {arr(a.authorInterpretations).length > 0 && (
        <Section title="How the authors interpret it">
          <List items={arr(a.authorInterpretations)} />
        </Section>
      )}
      {arr(a.statistics).length > 0 && (
        <Section title="Statistical results explained">
          <ul className="space-y-2.5">
            {arr(a.statistics).map((s, i) => (
              <li key={i} className="text-[14.5px]">
                <code className="font-mono text-[12.5px] text-cyan/90 bg-cyan/5 px-1.5 py-0.5 rounded">{s.item}</code>
                <p className="text-soft/90 mt-1">{s.explanation}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {arr(a.limitations).length > 0 && (
        <Section title="Limitations">
          <ul className="space-y-1.5">
            {arr(a.limitations).map((l, i) => (
              <li key={i} className="text-[14.5px] text-soft/90 flex gap-2 items-start">
                <Chip tone={l.basis === "stated_by_authors" ? "neutral" : "warn"} className="shrink-0 mt-0.5">
                  {l.basis === "stated_by_authors" ? "Stated by authors" : "Inferred from design"}
                </Chip>
                <span>{l.limitation}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {arr(a.terminology).length > 0 && (
        <Section title="Terminology">
          <dl className="grid sm:grid-cols-2 gap-3">
            {arr(a.terminology).map((t, i) => (
              <div key={i} className="rounded-lg bg-navy/50 border border-line/70 p-3">
                <dt className="text-[14px] text-white">{t.term}</dt>
                <dd className="text-[13.5px] text-soft/80 mt-0.5">{t.definition}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
      {(arr(a.uncertainty).length > 0 || a.consensusNote) && (
        <Section title="Uncertainty and context">
          {arr(a.uncertainty).length > 0 && <List items={arr(a.uncertainty)} />}
          {a.consensusNote && <p className="text-[14px] text-soft/80 mt-2">{a.consensusNote}</p>}
        </Section>
      )}
      <div className="mt-4 pt-4 border-t border-violet/15 text-xs text-muted space-y-1">
        <p>
          Reference: {r.reference.authors ? `${r.reference.authors.split(",").slice(0, 3).join(",")}${r.reference.authors.split(",").length > 3 ? " et al." : ""}. ` : ""}
          {r.reference.title}. {r.reference.journal ?? ""} {r.reference.year ?? ""}.{" "}
          {r.reference.doi ? <a className="text-cyan hover:underline" href={`https://doi.org/${r.reference.doi}`} target="_blank" rel="noopener noreferrer">doi:{r.reference.doi}</a> : r.reference.url ? <a className="text-cyan hover:underline" href={r.reference.url} target="_blank" rel="noopener noreferrer">{r.reference.id}</a> : r.reference.id}
        </p>
        <p>{r.disclaimer}</p>
      </div>
    </div>
  );
}
