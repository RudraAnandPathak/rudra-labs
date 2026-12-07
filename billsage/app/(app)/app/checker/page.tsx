"use client";
import { useStore } from "../../../../lib/client/store";
import { Empty, LinkButton, Notice, PageHeader, Section, StatusBadge, useServerResult } from "../../../../components/ui";
import { formatMoney, formatNumber } from "../../../../lib/money";
import type { VerificationResult } from "../../../../lib/schema";

export default function CheckerPage() {
  const { activeBill: bill, activeTariff, state } = useStore();
  const { data, error, loading } = useServerResult<{ verification: VerificationResult }>("/api/bills/verify", bill ? { bill, tariff: activeTariff, tolerance: state.settings.tolerance } : null, [bill, activeTariff, state.settings.tolerance]);
  if (!state.hydrated) return <PageHeader title="Calculation checker" />;
  if (!bill) return (<><PageHeader title="Calculation checker" /><Empty title="No bill loaded" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>Add a bill to check its arithmetic.</Empty></>);
  const v = data?.verification;
  const unitName = bill.utility === "electricity" ? "kWh" : bill.utility === "water" ? "kL" : "SCM";
  const order = ["verified_discrepancy", "potential_anomaly", "unverified_tariff_discrepancy", "missing_information", "no_discrepancy"];
  const findings = v ? [...v.findings].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status)) : [];
  return (
    <>
      <PageHeader title="Calculation checker" intro={`BillSage recomputes the sums on your bill and reports what it can prove. Differences under ${formatMoney(state.settings.tolerance)} are treated as rounding.`} />
      <Notice tone="info" title="What these results mean">A "verified mathematical discrepancy" means the printed numbers do not add up. It does not show that your provider overcharged you: there may be adjustments the bill does not print. Tariff comparisons are never verified.</Notice>
      <div className="mt-6" />
      {error && <Notice tone="bad" title="Could not run the checks">{error.message}</Notice>}
      {loading && !v && <p role="status" className="text-sm text-muted">Checking…</p>}
      {v && (
        <>
          <p className="mb-6 text-lg font-medium">{v.headline}</p>
          <ul className="space-y-5">
            {findings.map((f) => {
              const amt = (n: number) => (f.isUnits ? `${formatNumber(n)} ${unitName}` : formatMoney(n));
              return (
              <li key={f.id} className="border-t border-line pt-5 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-semibold">{f.title}</h2>
                  <StatusBadge status={f.status} />
                </div>
                <p className="mt-2 max-w-3xl text-[15px] leading-relaxed">{f.message}</p>
                {(f.expected != null || f.stated != null) && (
                  <dl className="num mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                    {f.stated != null && (<div><dt className="inline text-muted">Printed: </dt><dd className="inline font-medium">{amt(f.stated)}</dd></div>)}
                    {f.expected != null && (<div><dt className="inline text-muted">Recomputed: </dt><dd className="inline font-medium">{amt(f.expected)}</dd></div>)}
                    {f.difference != null && f.difference !== 0 && (<div><dt className="inline text-muted">Difference: </dt><dd className="inline font-medium">{amt(f.difference)}</dd></div>)}
                  </dl>
                )}
                {f.steps.length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-brand">Show the working</summary>
                    <ol className="num mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">{f.steps.map((s, i) => (<li key={i}>{s}</li>))}</ol>
                  </details>
                )}
              </li>
              );
            })}
          </ul>
          <Section>
            <div className="flex flex-wrap gap-3 pt-4">
              <LinkButton href="/app/complaint/" variant="secondary">Draft a request for review</LinkButton>
              <LinkButton href="/app/tariffs/" variant="secondary">{activeTariff ? "Change tariff" : "Add a tariff to compare"}</LinkButton>
            </div>
          </Section>
        </>
      )}
    </>
  );
}
