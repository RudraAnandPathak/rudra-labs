"use client";
import { useState } from "react";
import { Download, FileText, Table2 } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { postJson, ApiError } from "../../../../lib/client/api";
import { downloadBlob } from "../../../../lib/client/download";
import { historyToCsv } from "../../../../lib/csv";
import { Button, Empty, LinkButton, Notice, PageHeader, Section } from "../../../../components/ui";
import type { ReportModel } from "../../../../lib/report/model";

export default function ReportsPage() {
  const { activeBill: bill, activeTariff, points, state } = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [report, setReport] = useState<ReportModel | null>(null);
  if (!state.hydrated) return <PageHeader title="Reports" />;
  if (!bill) return (<><PageHeader title="Reports" /><Empty title="No bill loaded" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>Load a bill to build a report.</Empty></>);

  async function build() {
    setBusy(true);
    setErr("");
    try {
      const history = points.map(({ days, daily, key, ratePerUnit, ...p }) => p);
      const r = await postJson<{ report: ReportModel }>("/api/reports/generate", { bill, history, tariff: activeTariff });
      setReport(r.report);
      const { reportPdf } = await import("../../../../lib/report/pdf");
      downloadBlob(`billsage-report-${bill!.periodEnd ?? "bill"}.pdf`, (await reportPdf(r.report)) as BlobPart, "application/pdf");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "The report could not be built.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader title="Reports" intro="A PDF with the bill, the checks, the working, consumption, forecast and tariff comparison. The PDF is drawn in your browser." />
      <Section>
        <div className="flex flex-wrap gap-3">
          <Button busy={busy} onClick={build}><FileText className="size-4" /> Build PDF report</Button>
          <Button variant="secondary" disabled={!points.length} onClick={() => downloadBlob("billsage-history.csv", historyToCsv(points), "text/csv")}><Table2 className="size-4" /> Export history as CSV</Button>
        </div>
        {err && <div className="mt-4"><Notice tone="bad">{err}</Notice></div>}
      </Section>
      {report && (
        <Section title="What is in the report">
          <ol className="list-decimal space-y-1 pl-5 text-sm">{report.sections.map((s) => (<li key={s.id}>{s.title}</li>))}</ol>
          <p className="mt-4 max-w-2xl text-sm text-muted">{report.disclaimer}</p>
          <Button className="mt-4" variant="secondary" onClick={build}><Download className="size-4" /> Download again</Button>
        </Section>
      )}
    </>
  );
}
