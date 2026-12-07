"use client";
import { useEffect, useState } from "react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { CROPS, SOIL_TYPES } from "../../../lib/data/crops";
import { METHODS, STAGES, type IrrigationResult } from "../../../lib/irrigation";
import type { Area } from "../../../lib/units";
import { fmt } from "../../../lib/units";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Section, Select, Stat } from "../../../components/ui";
import { AreaInput } from "../../../components/area-input";

export default function IrrigationPage() {
  const { state } = useStore();
  const { t, tr } = useI18n();
  const [crop, setCrop] = useState("wheat");
  const [stage, setStage] = useState("mid");
  const [soil, setSoil] = useState("loam");
  const [area, setArea] = useState<Area>({ value: 1, unit: "acre", customBighaM2: null });
  const [method, setMethod] = useState("surface");
  const [days, setDays] = useState("7");
  const [et0, setEt0] = useState("");
  const [rain, setRain] = useState("0");
  const [eff, setEff] = useState("");
  const [soilWater, setSoilWater] = useState("");
  const [src, setSrc] = useState<"forecast" | "user">("user");
  const [res, setRes] = useState<IrrigationResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state.hydrated && state.farm) { setArea(state.farm.area); if (state.farm.soilType !== "unknown") setSoil(state.farm.soilType); if (state.farm.crops[0]) setCrop(state.farm.crops[0]); setMethod("surface"); } }, [state.hydrated, state.farm]);
  const wx = state.weather;
  function useForecast() { if (!wx || wx.meanEt0 === null) return; setEt0(String(wx.meanEt0)); setRain(String(wx.rainMm)); setDays(String(wx.days)); setSrc("forecast"); }

  async function run(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await postJson("/api/irrigation/calculate", { cropId: crop, stage, soilType: soil, area, method, et0MmPerDay: Number(et0), et0Source: src, periodDays: Number(days), rainfallMm: Number(rain || 0), efficiencyOverride: eff ? Number(eff) / 100 : null, waterInSoilMm: soilWater ? Number(soilWater) : null });
      setRes(r.result);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); setRes(null); } finally { setBusy(false); }
  }
  return (
    <div>
      <PageHeader title={tr("Irrigation planner", "सिंचाई योजना")} intro={tr("Estimates how much water your crop needs over the next days, using the FAO-56 method (crop coefficient × reference evapotranspiration), minus useful rain. It is an approximate guide, not an exact instruction.", "FAO-56 विधि (फसल गुणांक × संदर्भ वाष्पोत्सर्जन) और उपयोगी बारिश घटाकर अगले दिनों में फसल को कितना पानी चाहिए, इसका अनुमान। यह मोटा मार्गदर्शन है, सटीक निर्देश नहीं।")} />
      <form onSubmit={run} className="mb-8 rounded-xl border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={tr("Crop", "फसल")}><Select value={crop} onChange={(e) => setCrop(e.target.value)}>{CROPS.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</Select></Field>
          <Field label={tr("Growth stage", "वृद्धि की अवस्था")}><Select value={stage} onChange={(e) => setStage(e.target.value)}>{STAGES.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}</Select></Field>
          <Field label={tr("Soil type", "मिट्टी का प्रकार")}><Select value={soil} onChange={(e) => setSoil(e.target.value)}>{SOIL_TYPES.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}</Select></Field>
          <Field label={tr("Irrigation method", "सिंचाई की विधि")}><Select value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m.id} value={m.id}>{t(m.label)} (~{Math.round(m.efficiency * 100)}%)</option>)}</Select></Field>
          <Field label={tr("Days to plan for", "कितने दिनों की योजना")}><Input type="number" min="1" max="60" value={days} onChange={(e) => { setDays(e.target.value); setSrc("user"); }} /></Field>
        </div>
        <div className="mt-4"><AreaInput value={area} onChange={setArea} /></div>
        <Section title={tr("Weather inputs", "मौसम के इनपुट")}>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={useForecast} disabled={!wx || wx.meanEt0 === null}>{tr("Use my loaded forecast", "लोड किया पूर्वानुमान इस्तेमाल करें")}</Button>
            <p className="text-xs text-muted">{wx ? `${tr("Forecast from", "पूर्वानुमान")} ${wx.source}, ${new Date(wx.fetchedAt).toLocaleString()}` : tr("No forecast loaded. Open the Weather page first, or enter values yourself.", "कोई पूर्वानुमान लोड नहीं। पहले मौसम पेज खोलें या मान खुद दर्ज करें।")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={tr("Reference evapotranspiration ET0 (mm/day)", "संदर्भ वाष्पोत्सर्जन ET0 (मिमी/दिन)")} hint={src === "forecast" ? tr("From the forecast", "पूर्वानुमान से") : tr("Entered by you", "आपके द्वारा")}><Input required type="number" step="any" min="0" max="15" value={et0} onChange={(e) => { setEt0(e.target.value); setSrc("user"); }} /></Field>
            <Field label={tr("Expected rain over these days (mm)", "इन दिनों में अपेक्षित बारिश (मिमी)")}><Input type="number" step="any" min="0" value={rain} onChange={(e) => setRain(e.target.value)} /></Field>
            <Field label={tr("Water already in soil (mm, optional)", "मिट्टी में पहले से पानी (मिमी, वैकल्पिक)")}><Input type="number" step="any" min="0" value={soilWater} onChange={(e) => setSoilWater(e.target.value)} /></Field>
            <Field label={tr("Your system efficiency % (optional)", "आपकी प्रणाली की दक्षता % (वैकल्पिक)")} hint={tr("Leave empty to use the typical value.", "सामान्य मान के लिए खाली छोड़ें।")}><Input type="number" step="1" min="25" max="100" value={eff} onChange={(e) => setEff(e.target.value)} /></Field>
          </div>
        </Section>
        <Button type="submit" busy={busy}>{tr("Estimate water need", "पानी की ज़रूरत का अनुमान लगाएँ")}</Button>
      </form>
      {err && <Notice tone="bad">{err}</Notice>}
      {res && (
        <div className="space-y-6">
          <Notice tone="warn">{t(res.label)}</Notice>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={tr("Crop water use per day", "फसल का रोज़ का पानी उपयोग")} value={`${res.etcMmPerDay} mm`} sub={`Kc ${res.kc}`} />
            <Stat label={tr("Over the period", "पूरी अवधि में")} value={`${res.etcPeriodMm} mm`} />
            <Stat label={tr("Useful rain", "उपयोगी बारिश")} value={`${res.effectiveRainMm} mm`} sub={`${tr("of", "में से")} ${res.rainfallMm} mm`} />
            <Stat label={tr("Irrigation to apply", "देने के लिए सिंचाई")} value={`${res.grossIrrigationMm} mm`} sub={`${tr("at", "दक्षता")} ${Math.round(res.efficiency * 100)}%`} tone={res.grossIrrigationMm === 0 ? "good" : undefined} />
          </div>
          <Panel>
            <h2 className="text-lg font-bold text-forest">{tr("For your field", "आपके खेत के लिए")}</h2>
            <p className="num mt-2 text-2xl font-extrabold text-forest">{fmt(res.volumeM3, 1)} m³ <span className="text-base font-semibold text-muted">≈ {fmt(res.volumeLitres)} {tr("litres", "लीटर")}</span></p>
            <p className="num text-sm text-muted">{fmt(res.perHectareM3, 1)} m³/ha · {fmt(res.perAcreM3, 1)} m³/{tr("acre", "एकड़")}</p>
          </Panel>
          <Panel>
            <h2 className="text-lg font-bold text-forest">{tr("How often", "कितने अंतराल पर")}</h2>
            <p className="mt-1 text-sm">{t(res.interval.note)}</p>
            {res.interval.netDepthMm !== null && <p className="num mt-2 text-sm text-muted">{tr("Net depth per round", "हर बार शुद्ध गहराई")} {res.interval.netDepthMm} mm · {tr("gross", "कुल")} {res.interval.grossDepthMm} mm ≈ {res.interval.volumeM3} m³</p>}
          </Panel>
          {res.notes.length > 0 && <ul className="space-y-2">{res.notes.map((n, i) => <li key={i}><Notice tone="info">{t(n)}</Notice></li>)}</ul>}
          <Section title={tr("Assumptions", "मान्यताएँ")}><ul className="list-disc space-y-1 pl-5 text-sm">{res.assumptions.map((a, i) => <li key={i}>{t(a)}</li>)}</ul><p className="mt-2"><Badge tone="info">{tr("Approximate", "अनुमानित")}</Badge></p></Section>
        </div>
      )}
    </div>
  );
}
