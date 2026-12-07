"use client";
import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { NEEDS_LABEL, REPORTS } from "../../../lib/report/builders";
import { SEASONS, type Season } from "../../../lib/data/crops";
import { downloadBlob } from "../../../lib/client/download";
import { Button, Field, Notice, PageHeader, Panel, Select } from "../../../components/ui";

export default function ReportsPage() {
  const { state } = useStore();
  const { t, tr, lang } = useI18n();
  const [season, setSeason] = useState<Season>("rabi");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function pdf(id: string) {
    setBusy(id); setErr(null);
    try {
      const { buildReport } = await import("../../../lib/report/builders"); // loaded only when needed
      const { bytes, filename } = await buildReport(id, state, lang, { season });
      downloadBlob(filename, bytes as BlobPart, "application/pdf");
    } catch (e) { setErr(e instanceof Error ? e.message : "The report could not be created."); } finally { setBusy(null); }
  }
  async function csv(id: string) {
    const { csvRows } = await import("../../../lib/report/csv-rows");
    const d = csvRows(id, state, lang); if (!d) return;
    setBusy(`csv-${id}`); setErr(null);
    try {
      const res = await fetch("/api/reports/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      if (!res.ok) throw new Error(tr("The CSV could not be created.", "CSV नहीं बन सका।"));
      downloadBlob(`krishimitra-${id}.csv`, await res.blob(), "text/csv;charset=utf-8");
    } catch (e) { setErr(e instanceof Error ? e.message : "Error"); } finally { setBusy(null); }
  }
  return (
    <div>
      <PageHeader title={tr("Reports", "रिपोर्ट")} intro={tr("Download PDF reports to share with your family, a bank or your KVK. Reports are built on your device from the data you have saved here. Each one shows its sources, dates, assumptions and limits.", "परिवार, बैंक या KVK को देने के लिए PDF रिपोर्ट डाउनलोड करें। रिपोर्ट आपके डिवाइस पर यहाँ सहेजे डेटा से बनती हैं। हर रिपोर्ट में स्रोत, तारीख़, मान्यताएँ और सीमाएँ होती हैं।")} />
      <div className="mb-6 max-w-xs"><Field label={tr("Season for the crop report", "फसल रिपोर्ट के लिए मौसम")}><Select value={season} onChange={(e) => setSeason(e.target.value as Season)}>{SEASONS.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}</Select></Field></div>
      {err && <div className="mb-4"><Notice tone="bad">{err}</Notice></div>}
      <ul className="grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => { const need = r.needs(state); const hasCsv = ["soil", "market", "calendar", "economics"].includes(r.id) && !need; return (
          <li key={r.id}><Panel className="h-full">
            <h2 className="text-lg font-bold text-forest">{t(r.title)}</h2>
            <p className="mt-1 text-sm text-muted">{t(r.desc)}</p>
            {need && <p className="mt-2 text-sm font-semibold text-earth">{t(NEEDS_LABEL[need])}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button disabled={!!need || busy !== null} busy={busy === r.id} onClick={() => void pdf(r.id)}><FileDown className="size-4" aria-hidden />PDF</Button>
              {hasCsv && <Button variant="secondary" disabled={busy !== null} busy={busy === `csv-${r.id}`} onClick={() => void csv(r.id)}><FileSpreadsheet className="size-4" aria-hidden />CSV</Button>}
            </div>
          </Panel></li>); })}
      </ul>
      <p className="mt-6 text-xs text-muted">{tr("A fertiliser report is not included because the fertiliser amounts are entered by you on the Fertiliser page; use your browser's print option there.", "खाद रिपोर्ट शामिल नहीं है क्योंकि खाद की मात्रा आप खाद पेज पर खुद दर्ज करते हैं; वहाँ ब्राउज़र का प्रिंट विकल्प इस्तेमाल करें।")}</p>
    </div>
  );
}
