"use client";
import Link from "next/link";
import { Upload, ArrowRight, Trash2 } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { useServerResult, Button, Empty, LinkButton, Notice, PageHeader, Section, Stat, StatusBadge, Table } from "../../../../components/ui";
import { formatMoney, formatNumber } from "../../../../lib/money";
import { UNIT_LABEL, type VerificationResult } from "../../../../lib/schema";
import { longDate } from "../../../../lib/dates";

export default function Dashboard() {
  const { state, activeBill, activeTariff, dispatch } = useStore();
  const { data } = useServerResult<{ verification: VerificationResult }>("/api/bills/verify", activeBill ? { bill: activeBill, tariff: activeTariff, tolerance: state.settings.tolerance } : null, [activeBill, activeTariff, state.settings.tolerance]);
  if (!state.hydrated) return <PageHeader title="Dashboard" />;
  if (state.bills.length === 0)
    return (
      <>
        <PageHeader title="Dashboard" intro="Everything you add stays in this browser." />
        <Empty title="No bills yet" action={<LinkButton href="/app/upload/"><Upload className="size-4" /> Upload your first bill</LinkButton>}>
          Add a bill to see what each charge is, whether the arithmetic holds up, and what next month may cost.
        </Empty>
      </>
    );
  const v = data?.verification;
  return (
    <>
      <PageHeader title="Dashboard" intro="Your bills and the latest check at a glance." actions={<LinkButton href="/app/upload/"><Upload className="size-4" /> Add a bill</LinkButton>} />
      {activeBill && (
        <Section title={`${activeBill.provider ?? activeBill.utility[0].toUpperCase() + activeBill.utility.slice(1)} bill`} aside={<Link href="/app/analysis/" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">Full analysis <ArrowRight className="size-4" /></Link>}>
          <div className="grid gap-6 sm:grid-cols-3">
            <Stat label="Total payable" value={activeBill.statedTotalPayable != null ? formatMoney(activeBill.statedTotalPayable) : "Not stated"} note={activeBill.dueDate ? `Due ${longDate(activeBill.dueDate)}` : undefined} />
            <Stat label="Units billed" value={activeBill.unitsConsumed != null ? `${formatNumber(activeBill.unitsConsumed)} ${UNIT_LABEL[activeBill.utility]}` : "Not stated"} note={activeBill.periodEnd ? `Period ending ${longDate(activeBill.periodEnd)}` : undefined} />
            <div>
              <p className="text-sm text-muted">Calculation check</p>
              <p className="mt-1.5 text-[15px] leading-snug">{v ? v.headline : "Checking…"}</p>
            </div>
          </div>
          {v && (
            <div className="mt-5 flex flex-wrap gap-2">
              {(Object.keys(v.counts) as (keyof typeof v.counts)[]).filter((k) => v.counts[k] > 0).map((k) => (
                <span key={k} className="inline-flex items-center gap-2"><StatusBadge status={k} /><span className="num text-sm text-muted">×{v.counts[k]}</span></span>
              ))}
            </div>
          )}
        </Section>
      )}
      <Section title="Your bills">
        <Table
          head={["Bill", "Period end", "Units", "Total payable", ""]}
          align={["l", "l", "r", "r", "r"]}
          rows={state.bills.map((b) => [
            <button key="o" className="font-medium text-brand underline" onClick={() => dispatch({ type: "setActive", id: b.id })} aria-pressed={b.id === state.activeBillId}>{b.provider ?? b.utility} {b.id === state.activeBillId ? "(open)" : ""}</button>,
            b.periodEnd ? longDate(b.periodEnd) : "n/a",
            b.unitsConsumed != null ? formatNumber(b.unitsConsumed) : "n/a",
            b.statedTotalPayable != null ? formatMoney(b.statedTotalPayable) : "n/a",
            <Button key="d" variant="ghost" aria-label="Remove this bill" onClick={() => dispatch({ type: "removeBill", id: b.id })}><Trash2 className="size-4" /></Button>,
          ])}
        />
      </Section>
      {!state.settings.consentAi && <Notice tone="info" title="AI is off">Text PDFs and the checks work without it. Turn on AI in Settings to read scans and photos and to use the assistant.</Notice>}
    </>
  );
}
