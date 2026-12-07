"use client";
import { useMemo } from "react";
import { CircleCheck, CircleAlert, CircleHelp, CircleX, ListOrdered } from "lucide-react";
import type { CompanyProfile, ChecklistItem } from "@/lib/core/types";
import { assessBid, RECOMMENDATION_LABELS, BID_BASIS, type Rating } from "@/lib/core/bid";
import { evaluateEligibility, hasEntries } from "@/lib/core/eligibility";
import type { DocFull } from "@/lib/client/api";
import { EvidenceTab } from "../evidence";
import { Notice } from "../ui";

const RATING: Record<Rating, { icon: React.ReactNode; cls: string; label: string }> = {
  favourable: { icon: <CircleCheck size={16} />, cls: "b-ok", label: "Favourable" }, caution: { icon: <CircleAlert size={16} />, cls: "b-warn", label: "Caution" },
  unfavourable: { icon: <CircleX size={16} />, cls: "b-bad", label: "Unfavourable" }, unknown: { icon: <CircleHelp size={16} />, cls: "", label: "Unknown" },
};
const List = ({ title, items, tone }: { title: string; items: string[]; tone?: string }) => (
  <section className="card card-pad grid gap-2 content-start"><h3 className="text-base">{title}</h3>
    {items.length === 0 ? <p className="mute text-sm">None identified from the information available.</p> : <ul className="grid gap-2 pl-5 m-0 text-sm" style={{ listStyle: "disc", color: tone }}>{items.map((s, i) => <li key={i} className="t2">{s}</li>)}</ul>}
  </section>
);

export function BidDecision({ doc, profile, checklist }: { doc: DocFull; profile: CompanyProfile | null; checklist: ChecklistItem[] | null }) {
  const a = doc.analysis!;
  const b = useMemo(() => {
    const ready = !!profile && hasEntries(profile);
    const elig = ready ? evaluateEligibility(a.requirements, profile, doc.estValue ?? undefined) : null;
    const ck = checklist && checklist.length ? { done: checklist.filter((i) => i.done).length, total: checklist.length } : null;
    return assessBid({ analysis: a, eligibility: elig, checklist: ck });
  }, [a, profile, checklist, doc.estValue]);

  return (
    <div className="grid gap-5">
      <div className="card card-pad grid gap-2" style={{ borderColor: b.recommendation === "no_bid_indicated" ? "color-mix(in srgb, var(--bad) 50%, transparent)" : b.recommendation === "bid_feasible" ? "color-mix(in srgb, var(--ok) 50%, transparent)" : undefined }}>
        <div className="hint">Indication from the information available</div>
        <h2 className="text-2xl">{RECOMMENDATION_LABELS[b.recommendation]}</h2>
        <p className="t2 prose-narrow">{b.headline}</p>
      </div>
      <Notice tone="warn">{BID_BASIS || b.basis}</Notice>

      <section className="grid gap-3"><h2 className="text-lg">What this is based on</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {b.factors.map((f) => { const r = RATING[f.rating]; return (
            <div key={f.key} className="card card-pad grid gap-2 content-start">
              <div className="flex flex-wrap items-center gap-2"><span className={`badge ${r.cls}`}>{r.icon}{r.label}</span><h3 className="text-base">{f.label}</h3>{f.refs.length > 0 && <EvidenceTab evidence={f.refs} />}</div>
              <p className="t2 text-sm">{f.reason}</p>
            </div>); })}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <List title="Strengths" items={b.strengths} /><List title="Weaknesses" items={b.weaknesses} />
        <List title="Missing information or requirements" items={b.missing} />
        <section className="card card-pad grid gap-2 content-start"><h3 className="text-base">Risks to weigh</h3>
          {b.risks.length === 0 ? <p className="mute text-sm">No flagged clauses.</p> : <ul className="grid gap-2 list-none p-0 m-0">{b.risks.map((r) => <li key={r.id} className="text-sm flex flex-wrap items-center gap-2"><span className={`badge ${r.severity === "high" ? "b-bad" : r.severity === "medium" ? "b-warn" : "b-info"}`}>{r.severity}</span>{r.title}<EvidenceTab evidence={r.evidence} /></li>)}</ul>}
        </section>
      </div>
      <section className="card card-pad grid gap-3"><h3 className="text-base flex items-center gap-2"><ListOrdered size={17} /> Suggested next steps</h3>
        <ol className="grid gap-2 pl-5 m-0 text-sm">{b.nextSteps.map((s, i) => <li key={i} className="t2">{s}</li>)}</ol></section>
    </div>
  );
}
