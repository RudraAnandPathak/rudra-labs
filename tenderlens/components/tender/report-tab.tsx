"use client";
import { useState } from "react";
import { FileText, FileType2, Table2, Download, Sparkles } from "lucide-react";
import type { ChecklistItem, CompanyProfile } from "@/lib/core/types";
import { api, downloadFrom, saveBlob, type DocFull } from "@/lib/client/api";
import { makeReport, REPORT_MIME, type ReportFormat } from "@/lib/report";
import { getPrefs } from "@/lib/client/storage";
import { fmtBytes, fmtWhen } from "@/lib/client/format";
import { Busy, Notice, Spinner, useAsync, useToast } from "../ui";

const FORMATS: { f: ReportFormat; label: string; icon: React.ReactNode; note: string }[] = [
  { f: "pdf", label: "PDF report", icon: <FileText size={20} />, note: "To read, print or share" },
  { f: "docx", label: "Word report", icon: <FileType2 size={20} />, note: "To edit or add to a bid file" },
  { f: "csv", label: "CSV data", icon: <Table2 size={20} />, note: "Every detail as a spreadsheet" },
];

export function ReportTab({ doc, profile, checklist, onChange }: { doc: DocFull; profile: CompanyProfile | null; checklist: ChecklistItem[] | null; onChange: (d: DocFull) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<ReportFormat | "summary" | null>(null);
  const hist = useAsync(() => api.reports(doc.id), [doc.id]);
  const a = doc.analysis!;
  const ai = typeof window !== "undefined" && getPrefs().aiEnabled && getPrefs().aiConsent;
  const base = (doc.title || doc.name).replace(/\.[^.]+$/, "").replace(/[^\w]+/g, "-").slice(0, 50) || "tender";

  const make = async (f: ReportFormat) => {
    setBusy(f);
    try {
      const items = checklist ?? (await api.getChecklist(doc.id));
      const bytes = await makeReport(f, { fileName: doc.name, title: doc.title || doc.name, analysis: a, profile, checklist: items, estValue: doc.estValue });
      const blob = new Blob([bytes as BlobPart], { type: REPORT_MIME[f] });
      saveBlob(blob, `TenderLens-${base}.${f}`);
      try { await api.saveReport(doc.id, f, blob); hist.reload(); } catch { toast("The report was downloaded but could not be saved to your history.", "info"); }
      toast(`${f.toUpperCase()} report ready`, "ok");
    } catch (e) { toast((e as Error).message || "The report could not be built.", "err"); } finally { setBusy(null); }
  };
  const summarise = async () => {
    setBusy("summary");
    try { const s = await api.aiSummary(doc.id); onChange(await api.saveAnalysis(doc.id, { ...a, aiSummary: s })); toast("AI summary added to the report", "ok"); } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(null); }
  };

  return (
    <div className="grid gap-5">
      <div className="card card-pad grid gap-3">
        <h2 className="text-lg">Executive summary for the report</h2>
        {a.aiSummary ? <><p className="prose-narrow">{a.aiSummary.text}</p><span className="hint">AI-written from the extracted facts. It will be labelled as AI-written in the report.</span></> : <p className="t2">The report will list the key facts found in the document{ai ? ". You can also add a short AI-written summary." : "."}</p>}
        {ai && <div><button className="btn btn-sm" disabled={busy !== null} onClick={summarise}>{busy === "summary" ? <Spinner /> : <Sparkles size={14} />} {a.aiSummary ? "Write it again" : "Write an AI summary"}</button></div>}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {FORMATS.map(({ f, label, icon, note }) => (
          <div key={f} className="card card-pad grid gap-3 content-between"><div className="flex items-center gap-3"><span style={{ color: "var(--blue-text)" }}>{icon}</span><div><div className="font-semibold">{label}</div><div className="hint">{note}</div></div></div>
            <button className="btn btn-primary" disabled={busy !== null} onClick={() => void make(f)}>{busy === f ? <><Spinner /> Building</> : <><Download size={16} /> Download</>}</button></div>
        ))}
      </div>
      <Notice>Reports carry TenderLens and Rudra Labs branding, a page reference for every extracted value, and a clear note that they are not legal advice or an official eligibility decision. {!profile?.companyName && "No company profile is saved, so eligibility is shown as needing verification."}</Notice>

      <section className="card card-pad grid gap-3"><h3 className="text-base">Reports you generated before</h3>
        {hist.loading ? <Busy /> : !hist.data?.length ? <p className="mute text-sm">None yet.</p> : (
          <ul className="list-none p-0 m-0 grid">{hist.data.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hairline first:border-0"><span><strong>{r.format.toUpperCase()}</strong> <span className="hint">{fmtWhen(r.createdAt)} · {fmtBytes(r.size)}</span></span>
            <button className="btn btn-sm" onClick={() => void downloadFrom(`/reports/${r.id}`, `TenderLens-${base}.${r.format}`).catch((e: Error) => toast(e.message, "err"))}><Download size={14} /> Download</button></li>)}</ul>)}
      </section>
    </div>
  );
}
