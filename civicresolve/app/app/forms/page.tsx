"use client";
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Badge, Button, Check, Notice, PageHeader, Panel, Spinner, Textarea } from "../../../components/ui";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { fileToBase64 } from "../../../lib/client/files";
import { analyzeFormText, type FormAnalysis } from "../../../lib/engine/forms";
import type { Bi } from "../../../lib/i18n";

interface Result { status: "ok" | "no_text_layer" | "ok_scanned" | "unreadable"; file: { name: string; pages: number; characters: number }; analysis: FormAnalysis | null; explanation: { purpose: string; sections: { title: string; plain: string }[]; fieldHelp: { field: string; help: string }[]; cautions: string[] } | null; message?: Bi; ai: { used: boolean; reason?: string } }
const CODE: Record<string, [string, string]> = {
  file_not_pdf: ["That is not a PDF. Choose a PDF form.", "यह PDF नहीं है। PDF फ़ॉर्म चुनें।"],
  file_too_large: ["That file is too large. Try a smaller PDF (under 6 MB).", "फ़ाइल बहुत बड़ी है। छोटी PDF (6 MB से कम) चुनें।"],
  file_empty: ["The file is empty.", "फ़ाइल खाली है।"],
  pdf_encrypted: ["This PDF is password protected. Remove the password and try again.", "यह PDF पासवर्ड से सुरक्षित है। पासवर्ड हटाकर फिर कोशिश करें।"],
  pdf_corrupt: ["This PDF could not be opened. It may be damaged.", "यह PDF खुल नहीं सका। यह खराब हो सकती है।"],
};

export default function Forms() {
  const { tr, lang, t } = useI18n();
  const { state, dispatch } = useStore();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [res, setRes] = useState<Result | null>(null), [pasted, setPasted] = useState(""), [local, setLocal] = useState<FormAnalysis | null>(null);
  const [useAi, setUseAi] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const upload = async (file: File) => {
    setErr(""); setRes(null); setLocal(null);
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return setErr(tr(...CODE.file_not_pdf));
    setBusy(true);
    try {
      if (useAi) dispatch({ type: "settings", patch: { consentAi: true } });
      setRes(await postJson<Result>("/api/forms/explain", { fileName: file.name.slice(0, 200), mimeType: "application/pdf", dataBase64: await fileToBase64(file), lang, consent: useAi, useAi }));
    } catch (e) { setErr(e instanceof ApiError ? (CODE[e.code] ? tr(...CODE[e.code]) : e.message) : tr("Something went wrong.", "कुछ गलत हुआ।")); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const an = res?.analysis ?? local;
  return (
    <>
      <PageHeader title={tr("Form explainer", "फ़ॉर्म समझें")} intro={tr("Upload a PDF form to see its sections, fields and common terms in plain words. The file is read to answer and is not kept. This explains the form; it does not fill or submit it.", "फ़ॉर्म की PDF अपलोड करें और उसके भाग, खाने और सामान्य शब्द सरल भाषा में देखें। फ़ाइल केवल उत्तर देने के लिए पढ़ी जाती है, रखी नहीं जाती। यह फ़ॉर्म समझाता है; भरता या जमा नहीं करता।")} />
      <div className="max-w-3xl space-y-4">
        <Panel>
          <label htmlFor="pdf" className="block text-sm font-semibold">{tr("Choose a PDF form", "PDF फ़ॉर्म चुनें")}</label>
          <input ref={input} id="pdf" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} className="mt-2 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-royal file:px-4 file:font-bold file:text-white" />
          <div className="mt-4"><Check checked={useAi} onChange={(e) => setUseAi(e.target.checked)} label={tr("Also ask Google Gemini for a plain-language explanation. The form text (or the scan itself) is sent to Google for this one request. Do not upload forms that already contain your Aadhaar or bank details.", "सरल भाषा में व्याख्या के लिए Google Gemini से भी पूछें। फ़ॉर्म का पाठ (या स्कैन) इसी एक अनुरोध के लिए Google को भेजा जाता है। ऐसे फ़ॉर्म अपलोड न करें जिनमें आपका आधार या बैंक विवरण भरा हो।")} /></div>
          <p className="mt-3 text-xs text-muted">{tr("Without the box ticked, the text is analysed on our server without any AI and discarded.", "बॉक्स चुने बिना, पाठ हमारे सर्वर पर बिना AI के विश्लेषित होकर हटा दिया जाता है।")}</p>
        </Panel>
        {busy && <Spinner label={tr("Reading the PDF…", "PDF पढ़ रहे हैं…")} />}
        {err && <Notice tone="bad" title={tr("Could not read the file", "फ़ाइल नहीं पढ़ सके")}>{err}</Notice>}
        {res?.status === "no_text_layer" && (
          <Panel>
            <Notice tone="warn" title={tr("This looks like a scanned PDF", "यह स्कैन की हुई PDF लगती है")}>{res.message ? t(res.message) : ""}</Notice>
            <label htmlFor="paste" className="mt-4 block text-sm font-semibold">{tr("Paste or type the form text here", "फ़ॉर्म का पाठ यहाँ चिपकाएँ या लिखें")}</label>
            <Textarea id="paste" value={pasted} onChange={(e) => setPasted(e.target.value)} />
            <Button className="mt-2" onClick={() => setLocal(analyzeFormText(pasted))} disabled={pasted.trim().length < 20}>{tr("Analyse this text", "इस पाठ का विश्लेषण करें")}</Button>
            <p className="mt-2 text-xs text-muted">{tr("Or tick the Gemini box above and upload again to have the scan read.", "या ऊपर Gemini वाला बॉक्स चुनकर फिर अपलोड करें ताकि स्कैन पढ़ा जाए।")}</p>
          </Panel>
        )}
        {res?.status === "unreadable" && <Notice tone="warn" title={tr("The scan could not be read", "स्कैन पढ़ा नहीं जा सका")}>{res.message ? t(res.message) : ""}</Notice>}
        {res && res.ai.reason === "ai_not_configured" && <Notice title={tr("AI is not set up on this server", "इस सर्वर पर AI चालू नहीं है")}>{tr("Showing the non-AI analysis only.", "केवल बिना-AI विश्लेषण दिखा रहे हैं।")}</Notice>}
        {res && <p className="text-sm text-muted"><FileUp className="mr-1 inline size-4" aria-hidden />{res.file.name} · {tr(`${res.file.pages} page(s)`, `${res.file.pages} पृष्ठ`)}</p>}
        {res?.explanation && (
          <Panel>
            <div className="flex flex-wrap gap-2"><Badge tone="info">{tr("AI explanation (check against the form)", "AI व्याख्या (फ़ॉर्म से मिलाकर देखें)")}</Badge></div>
            <p className="mt-3 text-[15px]">{res.explanation.purpose}</p>
            {res.explanation.sections.length > 0 && <><h2 className="mt-4 font-extrabold text-navy">{tr("Sections", "भाग")}</h2><dl className="mt-1 space-y-2">{res.explanation.sections.map((s, i) => <div key={i}><dt className="font-bold">{s.title}</dt><dd className="text-[15px]">{s.plain}</dd></div>)}</dl></>}
            {res.explanation.fieldHelp.length > 0 && <><h2 className="mt-4 font-extrabold text-navy">{tr("What to write in each field", "हर खाने में क्या लिखें")}</h2><dl className="mt-1 space-y-2">{res.explanation.fieldHelp.map((s, i) => <div key={i}><dt className="font-bold">{s.field}</dt><dd className="text-[15px]">{s.help}</dd></div>)}</dl></>}
            {res.explanation.cautions.length > 0 && <ul className="mt-4 list-disc pl-5 text-sm text-warn">{res.explanation.cautions.map((c, i) => <li key={i}>{c}</li>)}</ul>}
          </Panel>
        )}
        {an && (
          <Panel>
            <h2 className="font-extrabold text-navy">{tr("What we found in the text", "पाठ में हमें क्या मिला")}</h2>
            {an.sections.length > 0 && <><h3 className="mt-3 text-sm font-bold text-muted">{tr("Sections", "भाग")}</h3><ul className="list-disc pl-5 text-[15px]">{an.sections.map((s, i) => <li key={i}>{s.title}</li>)}</ul></>}
            {an.fields.length > 0 && <><h3 className="mt-3 text-sm font-bold text-muted">{tr("Fields to fill", "भरने के खाने")}</h3><ul className="list-disc pl-5 text-[15px]">{an.fields.slice(0, 40).map((f, i) => <li key={i}>{f.label}</li>)}</ul></>}
            {an.terms.length > 0 && <><h3 className="mt-3 text-sm font-bold text-muted">{tr("Terms explained", "शब्दों के अर्थ")}</h3><dl className="space-y-2">{an.terms.map((x) => <div key={x.term}><dt className="font-bold">{x.term}</dt><dd className="text-[15px]">{t(x.meaning)}</dd></div>)}</dl></>}
            {an.sections.length + an.fields.length + an.terms.length === 0 && <p className="mt-2 text-sm text-muted">{tr("No clear sections, fields or common terms were found in this text.", "इस पाठ में स्पष्ट भाग, खाने या सामान्य शब्द नहीं मिले।")}</p>}
          </Panel>
        )}
      </div>
    </>
  );
}
