"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { useI18n, useStore, type FarmProfile, type Plot } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { downloadBlob } from "../../../lib/client/download";
import { AREA_UNITS, fmt, type AreaUnit } from "../../../lib/units";
import { STATES, STATE_HI, UP_DISTRICTS } from "../../../lib/data/states";
import { CROPS, SOIL_TYPES } from "../../../lib/data/crops";
import { Button, Check, Field, Input, Notice, PageHeader, Panel, Section, Select } from "../../../components/ui";
import { PlaceSearch } from "../../../components/place-search";

const MapPicker = dynamic(() => import("../../../components/map-picker"), { ssr: false, loading: () => <div className="h-[280px] rounded-xl border border-line bg-hair" /> });
const blank: FarmProfile = { name: "", state: "Uttar Pradesh", district: "", lat: null, lon: null, area: { value: 1, unit: "acre", customBighaM2: null }, soilType: "unknown", water: "limited", crops: [], plots: [] };
const uid = () => Math.random().toString(36).slice(2, 9);

export default function FarmPage() {
  const { state, dispatch, exportProfile, importProfile } = useStore();
  const { t, tr, lang } = useI18n();
  const [f, setF] = useState<FarmProfile>(blank);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "warn" | "bad"; text: string } | null>(null);
  const [info, setInfo] = useState<{ tier: string; unitNote: { en: string; hi: string }; hectare: number; acre: number } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (state.hydrated && !loaded) { if (state.farm) setF({ ...blank, ...state.farm }); setLoaded(true); } }, [state.hydrated, state.farm, loaded]);
  const unit = AREA_UNITS.find((u) => u.id === f.area.unit)!;
  const set = (p: Partial<FarmProfile>) => setF((x) => ({ ...x, ...p }));

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      const r = await postJson("/api/farm/analyze", { name: f.name, state: f.state, district: f.district, area: f.area, soilType: f.soilType, water: f.water, crops: f.crops });
      setInfo({ tier: r.result.regionTier, unitNote: r.result.area.unitNote, hectare: r.result.area.hectare, acre: r.result.area.acre });
      dispatch({ type: "farm", farm: f });
      setMsg({ tone: "ok", text: tr("Farm profile saved on this device.", "खेत प्रोफ़ाइल इसी डिवाइस पर सहेजी गई।") });
    } catch (x) { setMsg({ tone: "bad", text: x instanceof ApiError ? x.message : "Could not check the profile." }); }
  }
  const addPlot = () => set({ plots: [...f.plots, { id: uid(), name: `${tr("Plot", "प्लॉट")} ${f.plots.length + 1}`, area: { value: 1, unit: f.area.unit, customBighaM2: f.area.customBighaM2 }, cropId: null }] });
  const upPlot = (id: string, p: Partial<Plot>) => set({ plots: f.plots.map((x) => (x.id === id ? { ...x, ...p } : x)) });

  return (
    <div>
      <PageHeader title={tr("Smart farm profile", "स्मार्ट खेत प्रोफ़ाइल")} intro={tr("Tell KrishiMitra about your farm once. No account is needed, and the profile stays on this device unless you download it.", "अपने खेत के बारे में एक बार बताएँ। खाता नहीं चाहिए, और प्रोफ़ाइल इसी डिवाइस पर रहती है जब तक आप उसे डाउनलोड न करें।")}
        actions={<><Button variant="secondary" onClick={() => downloadBlob("krishimitra-profile.json", exportProfile(), "application/json")}><Download className="size-4" aria-hidden />{tr("Download profile", "प्रोफ़ाइल डाउनलोड करें")}</Button>
          <Button variant="secondary" onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden />{tr("Load profile", "प्रोफ़ाइल लोड करें")}</Button>
          <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label={tr("Load a profile file", "प्रोफ़ाइल फ़ाइल लोड करें")} onChange={async (e) => { const fl = e.target.files?.[0]; if (!fl) return; if (fl.size > 2_000_000) { setMsg({ tone: "bad", text: tr("File is too large.", "फ़ाइल बहुत बड़ी है।") }); return; } const err = importProfile(await fl.text()); setMsg(err ? { tone: "bad", text: err } : { tone: "ok", text: tr("Profile loaded.", "प्रोफ़ाइल लोड हुई।") }); setLoaded(false); e.target.value = ""; }} /></>} />
      {msg && <div className="mb-6"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <form onSubmit={save} noValidate>
        <Section title={tr("About the farm", "खेत के बारे में")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr("Farm name (optional)", "खेत का नाम (वैकल्पिक)")}><Input value={f.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label={tr("State or Union Territory", "राज्य या केंद्र शासित प्रदेश")}><Select value={f.state} onChange={(e) => set({ state: e.target.value, district: e.target.value === "Uttar Pradesh" ? f.district : f.district })}>{STATES.map((s) => <option key={s} value={s}>{lang === "hi" ? STATE_HI[s] ?? s : s}</option>)}</Select></Field>
            <Field label={tr("District", "ज़िला")}>
              <Input value={f.district} maxLength={60} list={f.state === "Uttar Pradesh" ? "up-districts" : undefined} onChange={(e) => set({ district: e.target.value })} />
              {f.state === "Uttar Pradesh" && <datalist id="up-districts">{UP_DISTRICTS.map((d) => <option key={d} value={d} />)}</datalist>}
            </Field>
            <Field label={tr("Soil type", "मिट्टी का प्रकार")} hint={tr("Choose “I do not know” if unsure. Your soil report will tell you more.", "पक्का न हो तो “मुझे नहीं पता” चुनें। मिट्टी रिपोर्ट से और पता चलेगा।")}><Select value={f.soilType} onChange={(e) => set({ soilType: e.target.value })}>{SOIL_TYPES.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}</Select></Field>
            <Field label={tr("Water for irrigation", "सिंचाई का पानी")}><Select value={f.water} onChange={(e) => set({ water: e.target.value as FarmProfile["water"] })}><option value="assured">{tr("Assured (tubewell, canal)", "पक्का (नलकूप, नहर)")}</option><option value="limited">{tr("Limited", "सीमित")}</option><option value="rainfed">{tr("Rainfed only", "केवल वर्षा")}</option></Select></Field>
          </div>
        </Section>

        <Section title={tr("Field size", "खेत का आकार")}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={tr("Total area", "कुल क्षेत्रफल")}><Input type="number" inputMode="decimal" min="0" step="any" value={f.area.value} onChange={(e) => set({ area: { ...f.area, value: Number(e.target.value) } })} /></Field>
            <Field label={tr("Unit", "इकाई")}><Select value={f.area.unit} onChange={(e) => set({ area: { ...f.area, unit: e.target.value as AreaUnit } })}>{AREA_UNITS.map((u) => <option key={u.id} value={u.id}>{t(u.label)}</option>)}</Select></Field>
            {f.area.unit === "bigha_custom" && <Field label={tr("One bigha in square metres", "एक बीघा कितने वर्ग मीटर")}><Input type="number" inputMode="decimal" min="1" step="any" value={f.area.customBighaM2 ?? ""} onChange={(e) => set({ area: { ...f.area, customBighaM2: e.target.value ? Number(e.target.value) : null } })} /></Field>}
          </div>
          <p className="mt-3 rounded-lg bg-earth-wash px-3 py-2 text-sm">{t(unit.explain)}</p>
          {info && <p className="num mt-2 text-sm text-muted">≈ {fmt(info.hectare, 3)} ha · {fmt(info.acre, 3)} {tr("acre", "एकड़")}</p>}
        </Section>

        <Section title={tr("Farm location", "खेत की जगह")} aside={f.lat !== null && f.lon !== null ? <span className="num text-sm text-muted">{f.lat}, {f.lon}</span> : undefined}>
          <p className="mb-3 text-sm text-muted">{tr("Used only to fetch the weather forecast. Search for your village or tap the map.", "केवल मौसम पूर्वानुमान लाने के लिए। अपना गाँव खोजें या नक्शे पर टैप करें।")}</p>
          <PlaceSearch onPick={(p) => set({ lat: p.latitude, lon: p.longitude, district: f.district || p.district || "", state: p.state && STATES.includes(p.state) ? p.state : f.state })} />
          <div className="mt-3"><MapPicker lat={f.lat} lon={f.lon} onPick={(la, lo) => set({ lat: la, lon: lo })} /></div>
          {f.lat !== null && <div className="mt-2"><Button variant="ghost" onClick={() => set({ lat: null, lon: null })}>{tr("Clear location", "जगह हटाएँ")}</Button></div>}
        </Section>

        <Section title={tr("Crops you grow", "आप कौन-सी फसलें उगाते हैं")}>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{CROPS.map((c) => <li key={c.id}><Check label={t(c.name)} checked={f.crops.includes(c.id)} onChange={(e) => set({ crops: e.target.checked ? [...f.crops, c.id] : f.crops.filter((x) => x !== c.id) })} /></li>)}</ul>
        </Section>

        <Section title={tr("Plots (optional)", "प्लॉट (वैकल्पिक)")} aside={<Button variant="secondary" onClick={addPlot} disabled={f.plots.length >= 12}><Plus className="size-4" aria-hidden />{tr("Add plot", "प्लॉट जोड़ें")}</Button>}>
          <p className="mb-3 text-sm text-muted">{tr("Plots appear in the 3D farm view on the home page, drawn to scale.", "प्लॉट होम पेज के 3D खेत दृश्य में अनुपात में दिखते हैं।")}</p>
          {f.plots.length === 0 ? <p className="text-sm text-muted">{tr("No plots added.", "कोई प्लॉट नहीं जोड़ा।")}</p> : (
            <ul className="space-y-3">{f.plots.map((p) => (
              <li key={p.id}><Panel><div className="grid items-end gap-3 sm:grid-cols-[1.2fr_0.8fr_1fr_1fr_auto]">
                <Field label={tr("Plot name", "प्लॉट का नाम")}><Input value={p.name} maxLength={40} onChange={(e) => upPlot(p.id, { name: e.target.value })} /></Field>
                <Field label={tr("Area", "क्षेत्रफल")}><Input type="number" min="0" step="any" value={p.area.value} onChange={(e) => upPlot(p.id, { area: { ...p.area, value: Number(e.target.value) } })} /></Field>
                <Field label={tr("Unit", "इकाई")}><Select value={p.area.unit} onChange={(e) => upPlot(p.id, { area: { ...p.area, unit: e.target.value as AreaUnit } })}>{AREA_UNITS.filter((u) => u.id !== "bigha_custom" || f.area.customBighaM2).map((u) => <option key={u.id} value={u.id}>{t(u.label)}</option>)}</Select></Field>
                <Field label={tr("Crop", "फसल")}><Select value={p.cropId ?? ""} onChange={(e) => upPlot(p.id, { cropId: e.target.value || null })}><option value="">{tr("Not set", "तय नहीं")}</option>{CROPS.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</Select></Field>
                <Button variant="danger" aria-label={`${tr("Remove", "हटाएँ")} ${p.name}`} onClick={() => set({ plots: f.plots.filter((x) => x.id !== p.id) })}><Trash2 className="size-4" aria-hidden /></Button>
              </div></Panel></li>))}</ul>)}
        </Section>

        <div className="flex flex-wrap gap-3"><Button type="submit">{tr("Save farm profile", "खेत प्रोफ़ाइल सहेजें")}</Button></div>
      </form>
    </div>
  );
}
