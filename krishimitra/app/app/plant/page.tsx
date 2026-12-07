"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, ShieldAlert } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { imageToJpegBase64 } from "../../../lib/client/files";
import { CROPS, SUPPORTED_DIAGNOSIS_CROPS } from "../../../lib/data/crops";
import { CONFIDENCE_LABEL, type Diagnosis } from "../../../lib/plant";
import { Badge, Button, Check, Field, Input, Notice, PageHeader, Panel, Section, Select, Spinner, type Tone } from "../../../components/ui";

interface Result { diagnosis: Diagnosis; referToExpert: boolean; cropSupported: boolean; removedUnsafeAdvice: number; disclaimer: { en: string; hi: string }; aiDisclosure: string }
const KIND: Record<string, { en: string; hi: string }> = { disease: { en: "Disease", hi: "रोग" }, pest: { en: "Pest", hi: "कीट" }, nutrient_deficiency: { en: "Nutrient deficiency", hi: "पोषक तत्व की कमी" }, water_stress: { en: "Water stress", hi: "पानी का तनाव" }, weather_damage: { en: "Weather damage", hi: "मौसम से नुकसान" }, weed_or_other: { en: "Weed or other", hi: "खरपतवार या अन्य" }, unclear: { en: "Unclear", hi: "अस्पष्ट" } };
const CTONE: Record<string, Tone> = { low: "watch", medium: "info", high: "good" };

export default function PlantPage() {
  const { state, dispatch } = useStore();
  const { t, tr } = useI18n();
  const [crop, setCrop] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (state.hydrated) setConsent(state.settings.consentAi); }, [state.hydrated, state.settings.consentAi]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function choose(f: File | undefined) {
    setRes(null); setErr(null);
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setErr(tr("Use a JPEG, PNG or WebP photo.", "JPEG, PNG या WebP फ़ोटो लें।")); return; }
    if (f.size > 12 * 1024 * 1024) { setErr(tr("The photo is larger than 12 MB.", "फ़ोटो 12 MB से बड़ी है।")); return; }
    setFileObj(f); setPreview(URL.createObjectURL(f));
  }
  async function run() {
    if (!fileObj) return;
    setBusy(true); setErr(null); setRes(null);
    try {
      const imageBase64 = await imageToJpegBase64(fileObj, 1600);
      const r = await postJson<Result & { ok: true }>("/api/plant/diagnose", { consent: true, lang: state.lang, cropId: crop || null, mimeType: "image/jpeg", imageBase64, note: note || undefined });
      setRes(r);
    } catch (x) { setErr(x instanceof ApiError ? x.message : (x as Error).message); } finally { setBusy(false); }
  }
  const d = res?.diagnosis;
  return (
    <div>
      <PageHeader title={tr("Plant health", "पौधे का स्वास्थ्य")} intro={tr("Upload a clear photo of the affected leaf, stem or fruit. You get possible causes with honest confidence, never a final diagnosis, and never a pesticide dose.", "प्रभावित पत्ते, तने या फल की साफ़ फ़ोटो अपलोड करें। आपको संभावित कारण ईमानदार भरोसे के साथ मिलते हैं, पक्का निदान या कीटनाशक की मात्रा नहीं।")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="grid gap-4">
            <Field label={tr("Crop", "फसल")} hint={tr("Diagnosis is designed for these crops.", "निदान इन फसलों के लिए बना है।")}><Select value={crop} onChange={(e) => setCrop(e.target.value)}><option value="">{tr("Not sure / other", "पक्का नहीं / अन्य")}</option>{CROPS.filter((c) => SUPPORTED_DIAGNOSIS_CROPS.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</Select></Field>
            <Field label={tr("Anything you noticed (optional)", "आपने क्या देखा (वैकल्पिक)")} hint={tr("For example: started a week ago, spreading from the lower leaves.", "जैसे: एक हफ़्ता पहले शुरू हुआ, निचले पत्तों से फैल रहा है।")}><Input value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} /></Field>
            <div>
              <Button variant="secondary" onClick={() => input.current?.click()}><Camera className="size-4" aria-hidden />{fileObj ? tr("Choose a different photo", "दूसरी फ़ोटो चुनें") : tr("Take or choose a photo", "फ़ोटो खींचें या चुनें")}</Button>
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" aria-label={tr("Plant photo", "पौधे की फ़ोटो")} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt={tr("Your plant photo", "आपकी पौधे की फ़ोटो")} className="max-h-72 rounded-lg border border-line object-contain" />}
            <Notice tone="warn" title={tr("Your photo goes to an external AI", "आपकी फ़ोटो बाहरी AI को जाती है")}>{tr("The photo is sent to Google's Gemini API for analysis and is not kept by KrishiMitra. Location data in the photo is removed before sending.", "फ़ोटो विश्लेषण के लिए Google के Gemini API को भेजी जाती है और कृषिमित्र उसे नहीं रखता। भेजने से पहले फ़ोटो से लोकेशन डेटा हटा दिया जाता है।")}</Notice>
            <Check checked={consent} onChange={(e) => { setConsent(e.target.checked); dispatch({ type: "settings", patch: { consentAi: e.target.checked } }); }} label={tr("I agree to send this photo to the AI service.", "मैं यह फ़ोटो AI सेवा को भेजने के लिए सहमत हूँ।")} />
            <Button disabled={!consent || !fileObj} busy={busy} onClick={run}>{tr("Check this plant", "इस पौधे की जाँच करें")}</Button>
          </div>
        </Panel>
        <div>
          {busy && <Spinner label={tr("Looking at the photo…", "फ़ोटो देखी जा रही है…")} />}
          {err && <Notice tone="bad">{err}</Notice>}
          {res && d && (
            <div className="space-y-4">
              {res.referToExpert && <Notice tone="warn" title={tr("Please show this plant to an expert", "कृपया यह पौधा किसी विशेषज्ञ को दिखाएँ")}><span className="flex gap-2"><ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{d.expertReason || tr("The result is not certain enough to act on. Take the plant, or clear photos, to your KVK or agriculture officer, or call the Kisan Call Centre 1800-180-1551.", "नतीजा इतना पक्का नहीं कि उस पर काम किया जाए। पौधा या साफ़ फ़ोटो अपने KVK या कृषि अधिकारी को दिखाएँ, या किसान कॉल सेंटर 1800-180-1551 पर फ़ोन करें।")}</span></Notice>}
              {!d.imageUsable && <Notice tone="bad">{d.imageIssue || tr("The photo could not be used. Try a clearer, closer photo in daylight.", "फ़ोटो काम की नहीं थी। दिन की रोशनी में साफ़, पास से फ़ोटो लें।")}</Notice>}
              {crop && !res.cropSupported && <Notice tone="info">{tr("This crop is outside the crops this tool is built for, so treat the result with extra care.", "यह फसल उन फसलों में नहीं है जिनके लिए यह औज़ार बना है, इसलिए नतीजे पर और सावधानी रखें।")}</Notice>}
              {d.cropIdentified && <p className="text-sm"><strong>{tr("Crop seen in the photo:", "फ़ोटो में फसल:")}</strong> {d.cropIdentified}</p>}
              {d.possibleCauses.length > 0 && <Section title={tr("Possible causes", "संभावित कारण")}><ul className="space-y-3">{d.possibleCauses.map((c, i) => <li key={i}><Panel><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-forest">{c.name}</h3><Badge tone={CTONE[c.confidence]}>{t(CONFIDENCE_LABEL[c.confidence])}</Badge><span className="text-xs text-muted">{t(KIND[c.kind])}</span></div>{c.why && <p className="mt-1 text-sm">{c.why}</p>}</Panel></li>)}</ul></Section>}
              {d.visibleSymptoms.length > 0 && <Section title={tr("What is visible", "क्या दिख रहा है")}><ul className="list-disc space-y-1 pl-5 text-sm">{d.visibleSymptoms.map((s, i) => <li key={i}>{s}</li>)}</ul></Section>}
              {d.nextSteps.length > 0 && <Section title={tr("Safe next steps", "सुरक्षित अगले कदम")}><ul className="list-disc space-y-1 pl-5 text-sm">{d.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ul></Section>}
              <Notice tone="info" title={tr("How sure is this?", "यह कितना पक्का है?")}>{d.uncertainty}</Notice>
              {res.removedUnsafeAdvice > 0 && <p className="text-xs text-muted">{tr("Pesticide dose or mixture advice from the AI was removed. KrishiMitra never gives chemical doses.", "AI की कीटनाशक मात्रा या मिश्रण वाली सलाह हटा दी गई। कृषिमित्र कभी रासायनिक मात्रा नहीं बताता।")}</p>}
              <p className="text-xs text-muted">{t(res.disclaimer)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
