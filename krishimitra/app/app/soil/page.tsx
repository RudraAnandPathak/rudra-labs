"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileUp, Save } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { downloadBlob } from "../../../lib/client/download";
import { fileToBase64, imageToJpegBase64 } from "../../../lib/client/files";
import { PARAMS, LEVEL_LABEL, type SoilAnalysis, type SoilParam } from "../../../lib/soil";
import { buildCsv } from "../../../lib/csv";
import { cropById } from "../../../lib/data/crops";
import { Badge, Button, Check, Field, Input, Notice, PageHeader, Panel, Section, Select, Spinner } from "../../../components/ui";
import { Gauge } from "../../../components/charts";

const UNITS: Record<SoilParam, string[]> = { ph: [""], ec: ["dS/m", "mS/cm", "µS/cm"], oc: ["%", "g/kg"], n: ["kg/ha", "mg/kg"], p: ["kg/ha", "mg/kg"], k: ["kg/ha", "mg/kg"], s: ["mg/kg", "kg/ha"], zn: ["mg/kg"], fe: ["mg/kg"], mn: ["mg/kg"], cu: ["mg/kg"], b: ["mg/kg"] };
type Row = { value: string; unit: string; fromAi?: boolean };
const emptyRows = (): Record<SoilParam, Row> => Object.fromEntries(PARAMS.map((p) => [p.id, { value: "", unit: UNITS[p.id][0] }])) as Record<SoilParam, Row>;
const TONE = { good: "good", watch: "watch", bad: "bad", info: "info" } as const;

export default function SoilPage() {
  const { state, dispatch } = useStore();
  const { t, tr } = useI18n();
  const [rows, setRows] = useState(emptyRows());
  const [loaded, setLoaded] = useState(false);
  const [an, setAn] = useState<SoilAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [ext, setExt] = useState<{ busy: boolean; notes: string | null; error: string | null; found: number | null }>({ busy: false, notes: null, error: null, found: null });
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!state.hydrated || loaded) return;
    setConsent(state.settings.consentAi);
    if (state.soil) { const r = emptyRows(); for (const p of PARAMS) { const v = state.soil.values[p.id]; if (v?.value != null) r[p.id] = { value: String(v.value), unit: v.unit && UNITS[p.id].includes(v.unit) ? v.unit : UNITS[p.id][0] }; } setRows(r); }
    setLoaded(true);
  }, [state.hydrated, state.soil, state.settings.consentAi, loaded]);

  const values = useMemo(() => Object.fromEntries(PARAMS.map((p) => { const r = rows[p.id]; const n = r.value.trim() === "" ? null : Number(r.value); return [p.id, { value: n !== null && Number.isFinite(n) ? n : null, unit: UNITS[p.id][0] === "" ? undefined : r.unit }]; })), [rows]);
  const cropIds = state.farm?.crops.slice(0, 6) ?? [];

  async function analyze(e?: React.FormEvent) {
    e?.preventDefault(); setBusy(true); setErr(null);
    try { const r = await postJson("/api/soil/analyze", { values, cropIds }); setAn(r.result); } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); setAn(null); } finally { setBusy(false); }
  }
  async function extract(f: File) {
    setExt({ busy: true, notes: null, error: null, found: null });
    try {
      if (f.size > 6 * 1024 * 1024) throw new Error(tr("File is larger than 6 MB.", "फ़ाइल 6 MB से बड़ी है।"));
      const pdf = f.type === "application/pdf";
      if (!pdf && !/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error(tr("Use a PDF, JPEG, PNG or WebP file.", "PDF, JPEG, PNG या WebP फ़ाइल लें।"));
      const body = pdf ? { kind: "pdf", mimeType: "application/pdf", dataBase64: await fileToBase64(f) } : { kind: "image", mimeType: "image/jpeg", dataBase64: await imageToJpegBase64(f, 2000) };
      const r = await postJson("/api/soil/extract", { consent: true, lang: state.lang, ...body });
      const next = emptyRows();
      for (const id of Object.keys(r.values) as SoilParam[]) { const v = r.values[id]; next[id] = { value: String(v.value), unit: v.unit && UNITS[id].includes(v.unit) ? v.unit : UNITS[id][0], fromAi: true }; }
      setRows(next); setExt({ busy: false, notes: r.notes, error: null, found: r.found.length });
    } catch (x) { setExt({ busy: false, notes: null, error: x instanceof ApiError ? x.message : (x as Error).message, found: null }); }
  }
  const save = () => dispatch({ type: "soil", soil: { values: values as never, savedAt: new Date().toISOString() } });
  const csv = () => { if (!an) return; downloadBlob("soil-analysis.csv", buildCsv(["Parameter", "Value", "Unit", "Level", "Method", "Range source"], an.results.map((r) => [r.name.en, r.value, r.unit, LEVEL_LABEL[r.level].en, r.method.en, r.rangeSource.en]).concat(an.missing.map((m) => [m.name.en, "not measured", "", "", "", ""]))), "text/csv;charset=utf-8"); };

  return (
    <div>
      <PageHeader title={tr("Soil intelligence", "मिट्टी जाँच")} intro={tr("Enter the numbers from your soil test report, or upload the report and let the AI read them for you. Anything the report does not contain stays “not measured”, never zero.", "अपनी मिट्टी जाँच रिपोर्ट के आँकड़े दर्ज करें, या रिपोर्ट अपलोड करें और AI से पढ़वाएँ। रिपोर्ट में जो नहीं है वह “मापा नहीं गया” रहता है, शून्य नहीं।")} />
      <Section title={tr("Read a report with AI (optional)", "AI से रिपोर्ट पढ़वाएँ (वैकल्पिक)")}>
        <Panel>
          <p className="text-sm">{tr("Upload a photo or PDF of your Soil Health Card or lab report.", "अपने सॉइल हेल्थ कार्ड या लैब रिपोर्ट की फ़ोटो या PDF अपलोड करें।")}</p>
          <div className="mt-3"><Notice tone="warn" title={tr("What happens to your file", "आपकी फ़ाइल का क्या होता है")}>{tr("The file is sent to Google's Gemini API to read the numbers. KrishiMitra does not keep it. AI can misread digits, so always check the values below.", "फ़ाइल संख्याएँ पढ़ने के लिए Google के Gemini API को भेजी जाती है। कृषिमित्र इसे नहीं रखता। AI अंक गलत पढ़ सकता है, इसलिए नीचे के मान ज़रूर जाँचें।")}</Notice></div>
          <div className="mt-3"><Check checked={consent} onChange={(e) => { setConsent(e.target.checked); dispatch({ type: "settings", patch: { consentAi: e.target.checked } }); }} label={tr("I agree to send this file to the AI service.", "मैं यह फ़ाइल AI सेवा को भेजने के लिए सहमत हूँ।")} /></div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="secondary" disabled={!consent} busy={ext.busy} onClick={() => file.current?.click()}><FileUp className="size-4" aria-hidden />{tr("Choose report file", "रिपोर्ट फ़ाइल चुनें")}</Button>
            <input ref={file} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" aria-label={tr("Soil report file", "मिट्टी रिपोर्ट फ़ाइल")} onChange={(e) => { const f = e.target.files?.[0]; if (f) void extract(f); e.target.value = ""; }} />
            {ext.busy && <Spinner label={tr("Reading the report…", "रिपोर्ट पढ़ी जा रही है…")} />}
          </div>
          {ext.error && <div className="mt-3"><Notice tone="bad">{ext.error}</Notice></div>}
          {ext.found !== null && <div className="mt-3"><Notice tone="ok" title={tr(`${ext.found} values found. Check them below.`, `${ext.found} मान मिले। नीचे जाँचें।`)}>{ext.notes}</Notice></div>}
        </Panel>
      </Section>

      <form onSubmit={analyze}>
        <Section title={tr("Soil test values", "मिट्टी जाँच के मान")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PARAMS.map((p) => (
              <div key={p.id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-baseline justify-between gap-2"><span className="font-bold text-forest">{t(p.name)}</span>{rows[p.id].fromAi && <Badge tone="info">{tr("AI read", "AI ने पढ़ा")}</Badge>}</div>
                <div className="mt-2 flex gap-2">
                  <div className="grow"><Input type="number" inputMode="decimal" step="any" aria-label={t(p.name)} value={rows[p.id].value} onChange={(e) => setRows((r) => ({ ...r, [p.id]: { ...r[p.id], value: e.target.value, fromAi: false } }))} placeholder={tr("not measured", "मापा नहीं")} /></div>
                  {UNITS[p.id][0] !== "" && <div className="w-28"><Select aria-label={`${t(p.name)} ${tr("unit", "इकाई")}`} value={rows[p.id].unit} onChange={(e) => setRows((r) => ({ ...r, [p.id]: { ...r[p.id], unit: e.target.value } }))}>{UNITS[p.id].map((u) => <option key={u}>{u}</option>)}</Select></div>}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3"><Button type="submit" busy={busy}>{tr("Analyse soil", "मिट्टी का विश्लेषण करें")}</Button><Button variant="secondary" onClick={save}><Save className="size-4" aria-hidden />{tr("Save to my profile", "मेरी प्रोफ़ाइल में सहेजें")}</Button></div>
        </Section>
      </form>
      {err && <Notice tone="bad">{err}</Notice>}
      {an && (
        <div>
          <Section title={tr("Your soil dashboard", "आपकी मिट्टी का डैशबोर्ड")} aside={<Button variant="secondary" onClick={csv}><Download className="size-4" aria-hidden />CSV</Button>}>
            <p className="mb-3 text-sm">{t(an.summary)}</p>
            {an.errors.length > 0 && <div className="mb-4 space-y-2">{an.errors.map((e) => <Notice key={e.id} tone="bad" title={t(PARAMS.find((p) => p.id === e.id)!.name)}>{e.message}</Notice>)}</div>}
            <ul className="grid gap-4 md:grid-cols-2">
              {an.results.map((r) => (
                <li key={r.id}><Panel>
                  <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-forest">{t(r.name)}</h3><Badge tone={TONE[r.tone]}>{t(LEVEL_LABEL[r.level])}</Badge></div>
                  <p className="num mt-1 text-2xl font-extrabold text-forest">{r.value} <span className="text-sm font-semibold text-muted">{r.unit}</span></p>
                  {(r.entered.unit !== r.unit) && <p className="text-xs text-muted">{tr("Entered as", "दर्ज")} {r.entered.value} {r.entered.unit}</p>}
                  <div className="mt-2"><Gauge position={r.gauge} tone={TONE[r.tone]} /></div>
                  <p className="mt-2 text-sm">{t(r.meaning)}</p>
                  <details className="mt-2 text-sm"><summary className="min-h-8 cursor-pointer font-bold text-green-deep">{tr("About this measure and the range", "इस माप और सीमा के बारे में")}</summary><p className="mt-1">{t(r.explain)}</p><p className="mt-1"><strong>{tr("Method:", "विधि:")}</strong> {t(r.method)}</p><p className="mt-1"><strong>{tr("Range source:", "सीमा का स्रोत:")}</strong> {t(r.rangeSource)}</p><p className="mt-1 text-muted">{t(r.rangeApplicability)}</p></details>
                </Panel></li>
              ))}
            </ul>
            {an.missing.length > 0 && <div className="mt-4"><Notice tone="info" title={tr("Not measured", "मापा नहीं गया")}>{an.missing.map((m) => t(m.name)).join(", ")}</Notice></div>}
          </Section>
          {an.cropNotes.length > 0 && <Section title={tr("What this means for your crops", "आपकी फसलों के लिए इसका मतलब")}><ul className="space-y-2 text-sm">{an.cropNotes.map((n, i) => <li key={i} className="flex gap-2"><Badge tone={TONE[n.tone]}>{cropById(n.cropId) ? t(cropById(n.cropId)!.name) : n.cropId}</Badge><span>{t(n.text)}</span></li>)}</ul></Section>}
          {cropIds.length === 0 && <p className="mb-4 text-sm text-muted">{tr("Choose crops on the Farm profile to see crop-specific notes.", "फसल-विशेष टिप्पणियाँ देखने के लिए खेत प्रोफ़ाइल में फसलें चुनें।")}</p>}
          <Notice tone="warn">{t(an.notice)}</Notice>
        </div>
      )}
    </div>
  );
}
