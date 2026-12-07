"use client";
import { useState } from "react";
import { useStore } from "../../../../lib/client/store";
import { filterPoints } from "../../../../lib/analytics";
import type { ForecastResult } from "../../../../lib/forecast";
import { METHOD_LABEL } from "../../../../lib/forecast";
import { ForecastChart } from "../../../../components/charts";
import { Empty, Field, LinkButton, Notice, PageHeader, Section, Select, Stat, Table, useServerResult } from "../../../../components/ui";
import { formatMoney, formatNumber } from "../../../../lib/money";
import { monthLabel } from "../../../../lib/dates";
import { UNIT_LABEL, UTILITIES, type Utility } from "../../../../lib/schema";

export default function ForecastPage() {
  const { points, activeTariff, activeBill, state } = useStore();
  const [utility, setUtility] = useState<Utility>(activeBill?.utility ?? "electricity");
  const scoped = filterPoints(points, { utility });
  const history = scoped.map(({ days, daily, key, ratePerUnit, ...p }) => p);
  const { data, error } = useServerResult<{ forecast: ForecastResult }>("/api/bills/forecast", state.hydrated && scoped.length ? { history, utility, tariff: activeTariff?.utility === utility ? activeTariff : null, sanctionedLoadKw: activeBill?.sanctionedLoadKw ?? state.settings.sanctionedLoadKw } : null, [scoped.length, utility, activeTariff, state.hydrated, JSON.stringify(history)]);
  const f = data?.forecast;
  const u = UNIT_LABEL[utility];
  return (
    <>
      <PageHeader title="Forecast" intro="An estimate of the next billing period from your own history. It is a range, not a promise." />
      <div className="mb-8 max-w-xs"><Field label="Utility"><Select value={utility} onChange={(e) => setUtility(e.target.value as Utility)}>{UTILITIES.map((x) => (<option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>))}</Select></Field></div>
      {scoped.length === 0 && <Empty title="No history to forecast from" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>A forecast needs at least three billing periods. Add bills or import a CSV in Consumption.</Empty>}
      {error && <Notice tone="bad" title="Could not forecast">{error.message}</Notice>}
      {f && f.status === "insufficient_data" && <Notice tone="info" title="Not enough history yet">{f.message}</Notice>}
      {f && f.status === "ok" && f.units && f.targetPeriod && (
        <>
          <Section>
            <div className="grid gap-6 sm:grid-cols-3">
              <Stat label={`Expected units, ${monthLabel(f.targetPeriod.monthKey)}`} value={`${formatNumber(f.units.mid)} ${u}`} note={`Likely between ${formatNumber(f.units.low)} and ${formatNumber(f.units.high)}`} />
              <Stat label="Estimated cost" value={f.cost ? formatMoney(f.cost.mid) : "Not available"} note={f.cost ? `Likely ${formatMoney(f.cost.low)} to ${formatMoney(f.cost.high)}` : "Add a tariff, or bills that include amounts"} />
              <Stat label="Confidence" value={f.confidence ? f.confidence[0].toUpperCase() + f.confidence.slice(1) : "n/a"} note={f.method ? METHOD_LABEL[f.method] : undefined} />
            </div>
            {f.cost?.basis === "derived_from_bills" && <p className="mt-3 text-sm text-muted">Cost uses the average rate from your own bills because no tariff is selected, so slab changes are not reflected.</p>}
          </Section>
          <Section title="History and forecast">
            <ForecastChart history={scoped.map((p) => ({ label: monthLabel(p.key), value: p.units }))} forecast={{ label: monthLabel(f.targetPeriod.monthKey), low: f.units.low, mid: f.units.mid, high: f.units.high }} unit={u} />
            <p className="mt-2 text-sm text-muted">Blue: units billed. Orange dot: forecast. Shaded: likely range.</p>
          </Section>
          {f.backtest && f.backtest.length > 0 && (
            <Section title="How the method was chosen">
              <Table head={["Method", "Typical error", "Tested on"]} align={["l", "r", "r"]} rows={f.backtest.map((b) => [METHOD_LABEL[b.method] + (b.method === f.method ? " (used)" : ""), b.mape != null ? `${Math.round(b.mape * 100) / 100}%` : `${formatNumber(b.mae)} units`, `${b.points} past periods`])} />
            </Section>
          )}
          <Section title="Assumptions"><ul className="list-disc space-y-1 pl-5 text-sm">{f.assumptions.map((x) => (<li key={x}>{x}</li>))}</ul></Section>
        </>
      )}
    </>
  );
}
