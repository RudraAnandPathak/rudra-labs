"use client";
import Link from "next/link";
import { useStore } from "../../../../lib/client/store";
import { Empty, LinkButton, Notice, PageHeader, Section, Stat, StatusBadge, Table, useServerResult } from "../../../../components/ui";
import { HBars } from "../../../../components/charts";
import { formatMoney, formatNumber, pct } from "../../../../lib/money";
import { UNIT_LABEL, type VerificationResult } from "../../../../lib/schema";
import type { GlossaryEntry } from "../../../../lib/glossary";

interface Analysis {
  breakdown: { lines: { id: string; label: string; category: string; amount: number; share: number; explanation: string; quantity: number | null; rate: number | null }[]; composition: { category: string; amount: number; share: number }[]; currentChargesTotal: number; previousDues: number; perUnit: number | null };
  verification: VerificationResult;
  glossary: GlossaryEntry[];
}

export default function AnalysisPage() {
  const { activeBill: bill, activeTariff, state } = useStore();
  const { data, error, loading } = useServerResult<Analysis>("/api/bills/analyze", bill ? { bill, tariff: activeTariff, tolerance: state.settings.tolerance } : null, [bill, activeTariff, state.settings.tolerance]);
  if (!state.hydrated) return <PageHeader title="Bill analysis" />;
  if (!bill) return (<><PageHeader title="Bill analysis" /><Empty title="No bill loaded" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>Add a bill to see it broken down.</Empty></>);
  const u = UNIT_LABEL[bill.utility];
  const missing = data?.verification.findings.filter((f) => f.status === "missing_information") ?? [];
  return (
    <>
      <PageHeader title="Bill analysis" intro="Where the money on this bill goes, in plain language." actions={<LinkButton variant="secondary" href="/app/upload/?edit=1">Edit bill details</LinkButton>} />
      {error && <Notice tone="bad" title="Could not analyze">{error.message}</Notice>}
      {loading && !data && <p role="status" className="text-sm text-muted">Analyzing…</p>}
      {data && (
        <>
          <Section>
            <div className="grid gap-6 sm:grid-cols-4">
              <Stat label="This period's charges" value={formatMoney(data.breakdown.currentChargesTotal)} note="Sum of the lines below" />
              <Stat label="Previous dues" value={formatMoney(data.breakdown.previousDues)} note="Carried over, not part of this period" />
              <Stat label="Total payable (printed)" value={bill.statedTotalPayable != null ? formatMoney(bill.statedTotalPayable) : "Not stated"} />
              <Stat label={`Cost per ${u}`} value={data.breakdown.perUnit != null ? formatMoney(data.breakdown.perUnit) : "n/a"} note="All charges ÷ units billed" />
            </div>
            <p className="mt-5 text-[15px]">{data.verification.headline} <Link className="font-semibold text-brand underline" href="/app/checker/">See the checks</Link></p>
          </Section>
          <Section title="Where it goes">
            {data.breakdown.composition.filter((c) => c.amount > 0).length > 0 ? <HBars data={data.breakdown.composition.filter((c) => c.amount > 0).map((c) => ({ label: c.category.replace("_", " "), value: c.amount }))} fmt={formatMoney} /> : <p className="text-sm text-muted">No itemised charges were found on this bill. Add them from Edit bill details to see the breakdown.</p>}
          </Section>
          {data.breakdown.lines.length > 0 && (
            <Section title="Every line, explained">
              <Table head={["Charge", "What it means", "Amount", "Share"]} align={["l", "l", "r", "r"]} rows={data.breakdown.lines.map((l) => [<span key="a"><span className="font-medium">{l.label}</span>{l.quantity != null && l.rate != null && <span className="block text-xs text-muted">{formatNumber(l.quantity)} × {l.rate}</span>}</span>, l.explanation, formatMoney(l.amount), l.share > 0 ? pct(l.share * 100, 0) : "n/a"])} />
            </Section>
          )}
          {missing.length > 0 && <Section title="What is missing"><ul className="list-disc space-y-1 pl-5 text-sm">{missing.map((f) => (<li key={f.id}><StatusBadge status="missing_information" /> <span className="ml-1">{f.message}</span></li>))}</ul></Section>}
          <Section title="Terms on your bill">
            <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {data.glossary.map((g) => (<div key={g.term}><dt className="font-semibold">{g.term}</dt><dd className="mt-0.5 text-sm leading-relaxed text-muted">{g.plain}</dd></div>))}
            </dl>
          </Section>
        </>
      )}
    </>
  );
}
