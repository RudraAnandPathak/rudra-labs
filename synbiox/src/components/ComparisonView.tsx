"use client";
import { AiLabel, Chip, formatDateTime } from "./ui";

export interface ComparisonResponse {
  comparison: {
    dimensions?: { dimension: string; cells: Record<string, string> }[];
    agreements?: { point: string; papers: string[] }[];
    disagreements?: { point: string; papers: string[]; possibleReasons?: string[] }[];
    methodologicalDifferences?: string[];
    overallSynthesis?: string;
    caveats?: string[];
  };
  labels: Record<string, { id: string; title: string; journal?: string; year?: string; doi?: string; url?: string }>;
  skipped: { id: string; title: string; reason: string }[];
  model: string;
  mode: string;
  generatedAt: string;
  disclaimer: string;
}

export function ComparisonView({ r }: { r: ComparisonResponse }) {
  const labels = Object.keys(r.labels);
  const c = r.comparison ?? {};
  return (
    <div className="ai-surface rounded-r-2xl p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <AiLabel model={r.model} />
        <Chip tone="violet">{r.mode === "beginner" ? "Beginner mode" : "Research mode"}</Chip>
        <Chip>Abstracts only</Chip>
        <span className="text-xs text-muted">{formatDateTime(r.generatedAt)}</span>
      </div>
      <div className="overflow-x-auto scrollbar-thin -mx-1">
        <table className="w-full min-w-[720px] text-[13.5px] border-separate border-spacing-0">
          <caption className="sr-only">Comparison matrix</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-muted font-normal p-2.5 w-40 align-bottom">Dimension</th>
              {labels.map((l) => (
                <th key={l} scope="col" className="text-left font-normal p-2.5 align-bottom">
                  <span className="text-cyan font-mono text-xs">{l}</span>
                  <a href={`/research/paper/?id=${encodeURIComponent(r.labels[l].id)}`} className="block text-soft hover:text-cyan leading-snug mt-0.5 line-clamp-2">
                    {r.labels[l].title}
                  </a>
                  <span className="text-xs text-muted">{[r.labels[l].journal, r.labels[l].year].filter(Boolean).join(", ")}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(c.dimensions ?? []).map((d) => (
              <tr key={d.dimension}>
                <th scope="row" className="text-left text-white font-medium p-2.5 border-t border-line/70 align-top">
                  {d.dimension}
                </th>
                {labels.map((l) => (
                  <td key={l} className="p-2.5 border-t border-line/70 align-top text-soft/90">
                    {d.cells?.[l] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid md:grid-cols-2 gap-6 mt-6">
        <div>
          <h3 className="text-white font-medium mb-2">Where they agree</h3>
          {(c.agreements ?? []).length ? (
            <ul className="space-y-2 text-[14px] text-soft/90">
              {c.agreements!.map((a, i) => (
                <li key={i}>
                  {a.point} <span className="font-mono text-xs text-cyan/80">{a.papers?.join(", ")}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No clear points of agreement identified.</p>
          )}
        </div>
        <div>
          <h3 className="text-white font-medium mb-2">Where they differ</h3>
          {(c.disagreements ?? []).length ? (
            <ul className="space-y-3 text-[14px] text-soft/90">
              {c.disagreements!.map((a, i) => (
                <li key={i}>
                  {a.point} <span className="font-mono text-xs text-cyan/80">{a.papers?.join(", ")}</span>
                  {a.possibleReasons?.length ? <p className="text-[13px] text-muted mt-0.5">Possible reasons: {a.possibleReasons.join("; ")}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No direct disagreements identified.</p>
          )}
        </div>
      </div>
      {(c.methodologicalDifferences ?? []).length > 0 && (
        <div className="mt-6">
          <h3 className="text-white font-medium mb-2">Differences in methodology</h3>
          <ul className="list-disc pl-5 space-y-1 text-[14px] text-soft/90 marker:text-violet/70">
            {c.methodologicalDifferences!.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      {c.overallSynthesis && (
        <div className="mt-6">
          <h3 className="text-white font-medium mb-2">Synthesis</h3>
          <p className="reading text-soft/90">{c.overallSynthesis}</p>
        </div>
      )}
      {(c.caveats ?? []).length > 0 && (
        <ul className="mt-4 text-[13px] text-muted list-disc pl-5 space-y-1">
          {c.caveats!.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
      {r.skipped.length > 0 && <p className="text-xs text-warn mt-3">Not compared (no abstract): {r.skipped.map((s) => s.title).join("; ")}</p>}
      <p className="text-xs text-muted mt-4 pt-4 border-t border-violet/15">{r.disclaimer}</p>
    </div>
  );
}

