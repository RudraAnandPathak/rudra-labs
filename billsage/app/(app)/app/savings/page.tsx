"use client";
import { useMemo, useState } from "react";
import { useStore } from "../../../../lib/client/store";
import { filterPoints } from "../../../../lib/analytics";
import { findInsights, simulateReduction } from "../../../../lib/savings";
import { Empty, Field, LinkButton, Notice, PageHeader, Section, Stat } from "../../../../components/ui";
import { NumInput } from "../../../../components/bill-editor";
import { formatMoney, formatNumber } from "../../../../lib/money";
import { UNIT_LABEL } from "../../../../lib/schema";

export default function SavingsPage() {
  const { activeBill: bill, points, activeTariff, state } = useStore();
  const [reduction, setReduction] = useState<number | null>(10);
  const u = bill ? UNIT_LABEL[bill.utility] : "units";
  const insights = useMemo(() => (bill ? findInsights(filterPoints(points, { utility: bill.utility })) : []), [bill, points]);
  if (!state.hydrated) return <PageHeader title="Savings" />;
  if (!bill || bill.unitsConsumed == null) return (<><PageHeader title="Savings" /><Empty title="Load a bill with units to explore savings" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>The what-if tool starts from the units on your bill.</Empty></>);
  const sim = simulateReduction({ units: bill.unitsConsumed, reductionPct: reduction ?? 0, tariff: activeTariff?.utility === bill.utility ? activeTariff : null, sanctionedLoadKw: bill.sanctionedLoadKw ?? state.settings.sanctionedLoadKw, bill, amount: bill.statedCurrentCharges });
  return (
    <>
      <PageHeader title="Savings" intro="See what using less would change on this bill, and where your own history shows unusual use. These are estimates, not promises." />
      <Section title="What if I used less?">
        <div className="max-w-xs"><Field label="Reduce consumption by (%)"><NumInput value={reduction} onChange={setReduction} /></Field></div>
        <div className="mt-6 grid gap-6 sm:grid-cols-4">
          <Stat label={`Units now`} value={`${formatNumber(sim.basisUnits)} ${u}`} />
          <Stat label="Units after" value={`${formatNumber(sim.newUnits)} ${u}`} />
          <Stat label="Estimated cost after" value={sim.costAfter != null ? formatMoney(sim.costAfter) : "Not available"} note={sim.costBefore != null ? `Now ${formatMoney(sim.costBefore)}` : undefined} />
          <Stat label="Estimated saving" value={sim.saving != null ? formatMoney(sim.saving) : "Not available"} note={sim.method === "tariff" ? "Using your tariff" : sim.method === "average_rate" ? "Using your bill's average rate" : undefined} />
        </div>
        <ul className="mt-5 space-y-1 text-sm text-muted">{sim.notes.map((n) => (<li key={n}>{n}</li>))}</ul>
        {sim.method !== "tariff" && <p className="mt-3 text-sm">Add a tariff in <a href="/app/tariffs/" className="font-semibold text-brand underline">Tariffs</a> for a slab-aware estimate.</p>}
      </Section>
      <Section title="From your own history">
        {insights.length === 0 ? <Notice tone="info">No unusual consumption was found. This needs at least four periods of history{points.length < 4 ? ", and you have fewer" : ""}.</Notice> : (
          <ul className="space-y-4">{insights.map((i) => (<li key={i.id} className="max-w-3xl"><h3 className="font-semibold">{i.title}</h3><p className="mt-1 text-[15px] leading-relaxed text-muted">{i.message}</p></li>))}</ul>
        )}
      </Section>
    </>
  );
}
