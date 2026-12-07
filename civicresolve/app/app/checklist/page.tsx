"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { Badge, Button, Notice, PageHeader, Panel } from "../../../components/ui";
import { ServicePicker, Sources, T } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { SERVICE_BY_ID } from "../../../lib/data";
import { buildChecklist, checklistText } from "../../../lib/engine/checklist";
import { checklistReport } from "../../../lib/engine/reportdoc";
import { renderPdf } from "../../../lib/client/pdfdoc";
import { downloadBlob } from "../../../lib/client/download";

function Page_() {
  const { tr, lang } = useI18n();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const id = useSearchParams().get("service") ?? "";
  const s = SERVICE_BY_ID[id];
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const have = s ? state.docsHave[s.id] ?? [] : [];
  const c = s ? buildChecklist(s, have) : null;
  const pdf = async () => {
    if (!s) return; setBusy(true); setErr("");
    try { const bytes = await renderPdf(checklistReport(s, have, lang, new Date().toISOString().slice(0, 10)), lang); downloadBlob(`checklist-${s.id}.pdf`, bytes as BlobPart, "application/pdf"); }
    catch { setErr(tr("The PDF could not be created in this browser. Download the text version instead.", "इस ब्राउज़र में PDF नहीं बन सका। इसके बदले टेक्स्ट संस्करण डाउनलोड करें।")); }
    finally { setBusy(false); }
  };
  const Row = ({ d }: { d: NonNullable<typeof c>["required"][number] }) => (
    <li className="flex items-start gap-3 rounded-lg border border-line bg-white p-3">
      <input id={`d-${d.id}`} type="checkbox" className="mt-1 size-5 accent-[#315eca]" checked={have.includes(d.id)} onChange={() => dispatch({ type: "toggleDoc", serviceId: s!.id, docId: d.id })} />
      <label htmlFor={`d-${d.id}`} className="flex-1 text-[15px]"><span className="font-semibold"><T v={d.name} /></span>
        {d.condition && <span className="block text-sm text-muted">{tr("If:", "यदि:")} <T v={d.condition} /></span>}
        {d.format && <span className="block text-sm text-muted"><T v={d.format} /></span>}
        {d.alternatives && <span className="block text-sm text-muted">{tr("Alternatives:", "विकल्प:")} <T v={d.alternatives} /></span>}
      </label>
    </li>
  );
  return (
    <>
      <PageHeader title={tr("Document checklist", "दस्तावेज़ सूची")} intro={tr("Tick what you already have. Your ticks stay on this device.", "जो आपके पास है उसे चिह्नित करें। चिह्न इसी डिवाइस पर रहते हैं।")} />
      <div className="max-w-2xl"><ServicePicker value={id} onChange={(v) => router.replace(v ? `/app/checklist/?service=${v}` : "/app/checklist/")} /></div>
      {s && c && (
        <div className="mt-6 max-w-3xl">
          {!c.verified ? <Notice tone="warn" title={tr("No verified document list", "सत्यापित दस्तावेज़ सूची नहीं")}>{c.notVerifiedNote && <T v={c.notVerifiedNote} />}</Notice> : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <Badge tone={c.readyPercent === 100 ? "good" : "info"}>{c.readyPercent === null ? "" : tr(`${c.readyPercent}% of required documents ready`, `${c.readyPercent}% आवश्यक दस्तावेज़ तैयार`)}</Badge>
                {c.missing.length > 0 && <span className="text-sm text-muted">{tr(`${c.missing.length} required still missing`, `${c.missing.length} आवश्यक बाकी`)}</span>}
              </div>
              {c.required.length > 0 && <><h2 className="mb-2 font-bold text-navy">{tr("Required", "आवश्यक")}</h2><ul className="space-y-2">{c.required.map((d) => <Row key={d.id} d={d} />)}</ul></>}
              {c.conditional.length > 0 && <><h2 className="mb-2 mt-6 font-bold text-navy">{tr("Only in some cases", "कुछ मामलों में")}</h2><ul className="space-y-2">{c.conditional.map((d) => <Row key={d.id} d={d} />)}</ul></>}
              {c.optional.length > 0 && <><h2 className="mb-2 mt-6 font-bold text-navy">{tr("Optional", "वैकल्पिक")}</h2><ul className="space-y-2">{c.optional.map((d) => <Row key={d.id} d={d} />)}</ul></>}
            </>
          )}
          <Panel className="mt-6">
            <div className="flex flex-wrap gap-2">
              <Button onClick={pdf} busy={busy}><Download className="size-4" aria-hidden />{tr("Download PDF", "PDF डाउनलोड करें")}</Button>
              <Button variant="secondary" onClick={() => downloadBlob(`checklist-${s.id}.txt`, checklistText(s, c, lang), "text/plain;charset=utf-8")}><FileText className="size-4" aria-hidden />{tr("Download text", "टेक्स्ट डाउनलोड करें")}</Button>
              <Button variant="ghost" onClick={() => window.print()}>{tr("Print", "प्रिंट करें")}</Button>
            </div>
            {err && <p role="alert" className="mt-2 text-sm font-semibold text-bad">{err}</p>}
          </Panel>
          <Sources ids={s.documents.flatMap((d) => d.src).concat(s.sources)} />
        </div>
      )}
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><Page_ /></Suspense>; }
