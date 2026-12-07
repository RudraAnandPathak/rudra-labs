"use client";
import { useApi } from "@/lib/hooks";
import type { Trial } from "@/lib/types";
import { Chip, Empty, ErrorState, LoadingBlock, prettyStatus } from "./ui";

export function statusTone(s: string): "ok" | "cyan" | "warn" | "danger" | "neutral" {
  if (s === "RECRUITING" || s === "ENROLLING_BY_INVITATION") return "ok";
  if (s === "NOT_YET_RECRUITING" || s === "ACTIVE_NOT_RECRUITING") return "cyan";
  if (s === "SUSPENDED") return "warn";
  if (s === "TERMINATED" || s === "WITHDRAWN") return "danger";
  return "neutral";
}

export function phaseLabel(phases: string[]) {
  if (!phases.length) return "Phase not specified";
  return phases.map((p) => (p === "NA" ? "Not applicable" : p.replace("EARLY_PHASE", "Early phase ").replace("PHASE", "Phase "))).join(" / ");
}

export function RelatedTrials({ condition, intervention, size = 5 }: { condition?: string; intervention?: string; size?: number }) {
  const { data, error, loading, reload } = useApi<{ total: number; results: Trial[] }>("trials/search", {
    condition,
    intervention,
    pageSize: size,
    sort: "updated",
  });
  const q = condition ? `condition=${encodeURIComponent(condition)}` : `intervention=${encodeURIComponent(intervention ?? "")}`;
  if (loading) return <LoadingBlock label="Checking ClinicalTrials.gov" lines={3} />;
  if (error) return <ErrorState error={error} onRetry={reload} compact />;
  if (!data?.results.length) return <Empty title="No registered studies found." />;
  return (
    <>
      <ul className="divide-y divide-line/60">
        {data.results.map((t) => (
          <li key={t.nctId} className="py-3">
            <a href={`/trials/?id=${t.nctId}`} className="text-[14.5px] text-soft hover:text-cyan leading-snug">
              {t.title}
            </a>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="font-mono text-xs text-cyan/90">{t.nctId}</span>
              <Chip tone={statusTone(t.status)}>{prettyStatus(t.status)}</Chip>
              <span className="text-xs text-muted">{phaseLabel(t.phases)}</span>
            </div>
          </li>
        ))}
      </ul>
      <a href={`/trials/?${q}`} className="inline-block mt-3 text-sm text-cyan hover:underline">
        All {data.total.toLocaleString("en")} registered studies
      </a>
      <p className="text-xs text-muted mt-2">A registered trial shows that a question is being studied. It is not evidence that a treatment works.</p>
    </>
  );
}
