"use client";
import { useMemo, useRef, useState } from "react";
import { Download, Upload, Plus, Trash2 } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { analyze, calendarMonths, filterPoints, isFullMonth } from "../../../../lib/analytics";
import { CSV_TEMPLATE, MAX_CSV_BYTES, historyToCsv, parseHistoryCsv, type CsvError } from "../../../../lib/csv";
import { downloadBlob } from "../../../../lib/client/download";
import { ColumnChart } from "../../../../components/charts";
import { Button, Empty, Field, Input, Notice, PageHeader, Section, Select, Stat, Table } from "../../../../components/ui";
import { NumInput } from "../../../../components/bill-editor";
import { formatMoney, formatNumber, pct } from "../../../../lib/money";
import { monthLabel, longDate, isValidIsoDate } from "../../../../lib/dates";
import { UNIT_LABEL, UTILITIES, type Utility } from "../../../../lib/schema";

export default function AnalyticsPage() {
  const { points, state, dispatch } = useStore();
  const [utility, setUtility] = useState<Utility>("electricity");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [csvErrors, setCsvErrors] = useState<CsvError[]>([]);
  const [csvMsg, setCsvMsg] = useState("");
  const [manual, setManual] = useState({ start: "", end: "", units: null as number | null, amount: null as number | null });
  const [manualErr, setManualErr] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => filterPoints(points, { utility, from: from || undefined, to: to || undefined }), [points, utility, from, to]);
  const a = useMemo(() => analyze(shown), [shown]);
  const months = useMemo(() => calendarMonths(shown), [shown]);
  const u = UNIT_LABEL[utility];

  async function importCsv(f: File) {
    setCsvMsg("");
    setCsvErrors([]);
    if (f.size > MAX_CSV_BYTES) return setCsvErrors([{ line: 0, message: "That file is over 1 MB. Split it into smaller files." }]);
    const r = parseHistoryCsv(await f.text(), utility);
    const known = new Set(points.map((p) => `${p.utility}|${p.periodEnd}`));
    const fresh = r.points.filter((p) => !known.has(`${p.utility}|${p.periodEnd}`));
    if (fresh.length) dispatch({ type: "addHistory", points: fresh });
    setCsvErrors(r.errors);
    setCsvMsg(`Read ${r.rowsRead} rows: added ${fresh.length}${r.points.length - fresh.length ? `, skipped ${r.points.length - fresh.length} that you already had` : ""}${r.errors.length ? `, ${r.errors.length} with problems` : ""}.`);
  }
  function addManual() {
    if (!isValidIsoDate(manual.end)) return setManualErr("Enter the period end date.");
    if (manual.start && !isValidIsoDate(manual.start)) return setManualErr("The start date is not valid.");
    if (manual.start && manual.start > manual.end) return setManualErr("The start date is after the end date.");
    if (manual.units == null || manual.units < 0) return setManualErr("Enter the units used.");
    if (points.some((p) => p.utility === utility && p.periodEnd === manual.end)) return setManualErr("You already have an entry for that period end.");
    setManualErr("");
    dispatch({ type: "addHistory", points: [{ id: `m-${Date.now().toString(36)}`, utility, periodStart: manual.start || null, periodEnd: manual.end, units: manual.units, amount: manual.amount, source: "manual" }] });
    setManual({ start: "", end: "", units: null, amount: null });
  }

  const chart = shown.map((p) => ({ label: monthLabel(p.key), value: p.daily != null ? Math.round(p.daily * 100) / 100 : p.units }));
  const useDaily = shown.length > 0 && shown.every((p) => p.daily != null);

  return (
    <>
      <PageHeader title="Consumption" intro="Trends from the bills and history you have added. BillSage only shows what you give it; there is no sample data." actions={
        <>
          <Button variant="secondary" onClick={() => downloadBlob("billsage-template.csv", CSV_TEMPLATE, "text/csv")}><Download className="size-4" /> CSV template</Button>
          <Button variant="secondary" disabled={!shown.length} onClick={() => downloadBlob("billsage-history.csv", historyToCsv(shown), "text/csv")}><Download className="size-4" /> Export CSV</Button>
        </>} />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Field label="Utility"><Select value={utility} onChange={(e) => setUtility(e.target.value as Utility)}>{UTILITIES.map((x) => (<option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>))}</Select></Field>
        <Field label="From month"><Input type="month" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To month"><Input type="month" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>

      {shown.length === 0 ? (
        <Empty title="No consumption history for this selection">Upload bills, import a CSV, or add a past period below. Each bill you upload adds one entry.</Empty>
      ) : (
        <>
          <Section>
            <div className="grid gap-6 sm:grid-cols-4">
              <Stat label="Entries" value={a.count} />
              <Stat label={`Average per bill`} value={a.avgUnitsPerBill != null ? `${formatNumber(a.avgUnitsPerBill)} ${u}` : "n/a"} />
              <Stat label="Highest" value={a.highest ? `${formatNumber(a.highest.units)} ${u}` : "n/a"} note={a.highest ? monthLabel(a.highest.key) : undefined} />
              <Stat label="Lowest" value={a.lowest ? `${formatNumber(a.lowest.units)} ${u}` : "n/a"} note={a.lowest ? monthLabel(a.lowest.key) : undefined} />
            </div>
            <p className="mt-4 text-sm">Trend: <strong>{a.trend.replace("_", " ")}</strong>{a.totalAmount != null && <> · Total billed {formatMoney(a.totalAmount)}</>}</p>
          </Section>
          <Section title={useDaily ? `${u} per day, by billing period` : `${u} per bill`}>
            <ColumnChart data={chart} unit={useDaily ? `${u}/day` : u} />
            {a.notes.map((n) => (<p key={n} className="mt-2 text-sm text-muted">{n}</p>))}
          </Section>
          {(a.mom.length > 0 || a.yoy.length > 0) && (
            <Section title="Changes">
              <div className="grid gap-6 lg:grid-cols-2">
                <div><h3 className="mb-2 text-sm font-semibold">Month on month</h3><Table head={["Period", `Change (${u})`]} align={["l", "r"]} rows={a.mom.slice(-6).map((c) => [monthLabel(c.to.key), c.unitsPct == null ? "n/a" : `${c.unitsPct > 0 ? "+" : ""}${pct(c.unitsPct, 1)}`])} /></div>
                <div><h3 className="mb-2 text-sm font-semibold">Year on year</h3>{a.yoy.length ? <Table head={["Period", `Change (${u})`]} align={["l", "r"]} rows={a.yoy.slice(-6).map((c) => [monthLabel(c.to.key), c.unitsPct == null ? "n/a" : `${c.unitsPct > 0 ? "+" : ""}${pct(c.unitsPct, 1)}`])} /> : <p className="text-sm text-muted">Needs a bill from the same month last year.</p>}</div>
              </div>
            </Section>
          )}
          {a.gaps.length > 0 && <Section title="Missing periods"><ul className="list-disc pl-5 text-sm">{a.gaps.map((g) => (<li key={g.after}>{g.missingMonths} missing between {longDate(g.after)} and {longDate(g.before)}</li>))}</ul></Section>}
          <Section title="The figures">
            <Table head={["Period end", "Days", `Units (${u})`, "Per day", "Amount", "Source", ""]} align={["l", "r", "r", "r", "r", "l", "r"]} rows={shown.map((p) => [longDate(p.periodEnd), p.days ?? "n/a", formatNumber(p.units), p.daily != null ? formatNumber(p.daily) : "n/a", p.amount != null ? formatMoney(p.amount) : "n/a", p.source, p.source === "bill" ? "" : <Button key="x" variant="ghost" aria-label={`Remove entry ending ${p.periodEnd}`} onClick={() => dispatch({ type: "removeHistory", id: p.id })}><Trash2 className="size-4" /></Button>])} />
            {months.some((m) => !isFullMonth(m)) && <p className="mt-2 text-xs text-muted">Calendar-month splits (used for month-level comparison) are pro-rated by day and partly covered months are not treated as full.</p>}
          </Section>
        </>
      )}
      <Section title="Add history">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 text-base font-semibold">Import a CSV</h3>
            <p className="mb-3 text-sm text-muted">Columns: utility, period_start, period_end, units, amount. Dates as YYYY-MM-DD or DD/MM/YYYY. Rows are added for the selected utility when the column is missing.</p>
            <input ref={file} aria-label="Choose a CSV file" type="file" accept=".csv,text/csv" className="sr-only" id="csv" onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0]).finally(() => { if (file.current) file.current.value = ""; })} />
            <Button variant="secondary" onClick={() => file.current?.click()}><Upload className="size-4" /> Choose CSV</Button>
            {csvMsg && <p role="status" className="mt-3 text-sm">{csvMsg}</p>}
            {csvErrors.length > 0 && (<div className="mt-3"><Notice tone="warn" title="Some rows were skipped"><ul className="list-disc pl-4">{csvErrors.slice(0, 8).map((e, i) => (<li key={i}>{e.line ? `Line ${e.line}: ` : ""}{e.message}</li>))}{csvErrors.length > 8 && <li>and {csvErrors.length - 8} more</li>}</ul></Notice></div>)}
          </div>
          <div>
            <h3 className="mb-3 text-base font-semibold">Add one past period</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Period start (optional)"><Input type="date" value={manual.start} onChange={(e) => setManual({ ...manual, start: e.target.value })} /></Field>
              <Field label="Period end"><Input type="date" value={manual.end} onChange={(e) => setManual({ ...manual, end: e.target.value })} /></Field>
              <Field label={`Units (${u})`}><NumInput value={manual.units} onChange={(v) => setManual({ ...manual, units: v })} /></Field>
              <Field label="Amount ₹ (optional)"><NumInput value={manual.amount} onChange={(v) => setManual({ ...manual, amount: v })} /></Field>
            </div>
            {manualErr && <p role="alert" className="mt-2 text-sm font-medium text-bad">{manualErr}</p>}
            <Button className="mt-3" variant="secondary" onClick={addManual}><Plus className="size-4" /> Add period</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
