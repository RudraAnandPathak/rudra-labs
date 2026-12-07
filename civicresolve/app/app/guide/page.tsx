"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Download, ExternalLink } from "lucide-react";
import { Badge, Button, Notice, PageHeader, Panel } from "../../../components/ui";
import { ServicePicker, Sources, T } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { SERVICE_BY_ID } from "../../../lib/data";
import { buildGuide } from "../../../lib/engine/guide";
import { guideReport } from "../../../lib/engine/reportdoc";
import { renderPdf } from "../../../lib/client/pdfdoc";
import { downloadBlob } from "../../../lib/client/download";

function Guide_() {
  const { tr, lang } = useI18n();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const id = useSearchParams().get("service") ?? "";
  const s = SERVICE_BY_ID[id];
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const done = s ? state.stepsDone[s.id] ?? [] : [];
  const g = s ? buildGuide(s, done) : null;
  const pdf = async () => {
    if (!s) return; setBusy(true); setErr("");
    try { downloadBlob(`guide-${s.id}.pdf`, (await renderPdf(guideReport(s, done, lang, new Date().toISOString().slice(0, 10)), lang)) as BlobPart, "application/pdf"); }
    catch { setErr(tr("The PDF could not be created in this browser.", "इस ब्राउज़र में PDF नहीं बन सका।")); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title={tr("Step-by-step guide", "चरण-दर-चरण गाइड")} intro={tr("Follow the official procedure at your own pace. You do the steps on the official portal or office; CivicResolve does not submit anything for you.", "आधिकारिक प्रक्रिया अपनी गति से अपनाएँ। चरण आप आधिकारिक पोर्टल या कार्यालय पर करते हैं; सिविकरिज़ॉल्व आपकी ओर से कुछ जमा नहीं करता।")} />
      <div className="max-w-2xl"><ServicePicker value={id} onChange={(v) => router.replace(v ? `/app/guide/?service=${v}` : "/app/guide/")} /></div>
      {s && g && (
        <div className="mt-6 max-w-3xl">
          <Notice title={tr("What this guide does", "यह गाइड क्या करती है")}><T v={g.notice} /></Notice>
          {g.notVerified && <div className="mt-4"><Notice tone="warn" title={tr("Official steps are not verified for this service", "इस सेवा के आधिकारिक चरण सत्यापित नहीं हैं")}>{tr("Only general preparation steps are shown. Check the official portal for the actual procedure.", "केवल सामान्य तैयारी के चरण दिखाए गए हैं। वास्तविक प्रक्रिया के लिए आधिकारिक पोर्टल देखें।")}</Notice></div>}
          <p className="mt-5 text-sm font-semibold" role="status">{tr(`${g.progress.done} of ${g.progress.total} steps marked done`, `${g.progress.total} में से ${g.progress.done} चरण पूरे`)}</p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-hair" aria-hidden><div className="h-full bg-royal transition-all" style={{ width: `${g.progress.total ? (g.progress.done / g.progress.total) * 100 : 0}%` }} /></div>
          <ol className="mt-5 space-y-4">
            {g.steps.map((st) => (
              <li key={st.id}>
                <Panel className={st.done ? "border-royal/50 bg-blue-wash" : ""}>
                  <div className="flex items-start gap-3">
                    <input id={`s-${st.id}`} type="checkbox" className="mt-1.5 size-5 accent-[#315eca]" checked={st.done} onChange={() => dispatch({ type: "toggleStep", serviceId: s.id, stepId: st.id })} aria-label={tr("Mark step as done", "चरण पूरा चिह्नित करें")} />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2"><span className="num grid size-7 place-items-center rounded-full bg-navy text-sm font-bold text-white">{st.n}</span><h2 className="text-lg font-extrabold text-navy"><T v={st.title} /></h2>{st.kind === "general" && <Badge tone="info">{tr("General advice", "सामान्य सलाह")}</Badge>}</div>
                      <p className="mt-2 text-[15px] leading-relaxed"><T v={st.description} /></p>
                      {st.where && <p className="mt-1 text-sm text-muted">{tr("Where:", "कहाँ:")} <T v={st.where} /></p>}
                      {st.documents.length > 0 && <p className="mt-1 text-sm">{tr("Keep ready:", "तैयार रखें:")} {st.documents.map((d) => (lang === "hi" ? d.hi : d.en)).join(", ")}</p>}
                      {st.outcome && <p className="mt-1 text-sm text-muted">{tr("You should have:", "आपके पास होना चाहिए:")} <T v={st.outcome} /></p>}
                      {st.warnings.map((w, i) => <p key={i} className="mt-2 flex gap-2 rounded-md bg-warn-wash p-2 text-sm text-warn"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /><T v={w} /></p>)}
                      {st.mistakes.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold text-navy">{tr("Common mistakes", "आम गलतियाँ")}</summary><ul className="mt-1 list-disc pl-5">{st.mistakes.map((m, i) => <li key={i}><T v={m} /></li>)}</ul></details>}
                      {st.url && <p className="mt-2"><a className="inline-flex items-center gap-1.5 text-sm font-bold text-royal-deep underline" href={st.url} target="_blank" rel="noopener noreferrer">{tr("Open official page", "आधिकारिक पृष्ठ खोलें")}<ExternalLink className="size-3.5" aria-hidden /></a></p>}
                    </div>
                  </div>
                </Panel>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2"><Button onClick={pdf} busy={busy}><Download className="size-4" aria-hidden />{tr("Download PDF", "PDF डाउनलोड करें")}</Button><Button variant="ghost" onClick={() => dispatch({ type: "resetGuide", serviceId: s.id })}>{tr("Reset progress", "प्रगति रीसेट करें")}</Button></div>
          {err && <p role="alert" className="mt-2 text-sm font-semibold text-bad">{err}</p>}
          <Sources ids={g.steps.flatMap((x) => x.sources.map((y) => y.id)).concat(s.sources)} />
        </div>
      )}
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><Guide_ /></Suspense>; }
