"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { SEASONS, SOIL_TYPES, type Season } from "../../../lib/data/crops";
import { STATES, STATE_HI } from "../../../lib/data/states";
import { SUITABILITY_LABEL, type AdvisorResult, type CropAdvice } from "../../../lib/advisor";
import { monthRange } from "../../../lib/months";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Select, Spinner, type Tone } from "../../../components/ui";
import { CropGlyph } from "../../../components/crop-glyph";

const TONE: Record<string, Tone> = { well_suited: "good", possible: "watch", not_recommended: "bad" };
const monthNow = new Date().getMonth() + 1;
const defaultSeason = (): Season => (monthNow >= 6 && monthNow <= 9 ? "kharif" : monthNow >= 10 || monthNow <= 2 ? "rabi" : "zaid");

export default function CropsPage() {
  const { state } = useStore();
  const { t, tr, lang } = useI18n();
  const [season, setSeason] = useState<Season>(defaultSeason());
  const [st, setSt] = useState("Uttar Pradesh");
  const [soilType, setSoilType] = useState("unknown");
  const [water, setWater] = useState("limited");
  const [ph, setPh] = useState("");
  const [ec, setEc] = useState("");
  const [res, setRes] = useState<AdvisorResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!state.hydrated) return;
    if (state.farm) { setSt(state.farm.state); setSoilType(state.farm.soilType); setWater(state.farm.water); }
    const s = state.soil?.values;
    if (s?.ph?.value != null) setPh(String(s.ph.value));
    if (s?.ec?.value != null && (!s.ec.unit || s.ec.unit.toLowerCase() === "ds/m")) setEc(String(s.ec.value));
  }, [state.hydrated, state.farm, state.soil]);

  async function run(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await postJson("/api/crops/recommend", { season, state: st, soilType, water, ph: ph === "" ? null : Number(ph), ecDsm: ec === "" ? null : Number(ec) });
      setRes(r.result); setOpen(null);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); setRes(null); } finally { setBusy(false); }
  }
  const grouped = useMemo(() => (res ? (["well_suited", "possible", "not_recommended"] as const).map((k) => ({ k, items: res.results.filter((r) => r.suitability === k) })).filter((g) => g.items.length) : []), [res]);

  return (
    <div>
      <PageHeader title={tr("AI crop advisor", "फसल सलाहकार")} intro={tr("Tell us your season, soil and water. We rank crops by how well they fit, and explain every reason. This is general guidance, not a promise of yield or income.", "अपना मौसम, मिट्टी और पानी बताएँ। हम फसलों को उनके मेल के अनुसार क्रम में रखते हैं और हर कारण समझाते हैं। यह सामान्य मार्गदर्शन है, उपज या आय का वादा नहीं।")} />
      <form onSubmit={run} className="mb-8 grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={tr("Season", "मौसम")}><Select value={season} onChange={(e) => setSeason(e.target.value as Season)}>{SEASONS.map((s) => <option key={s.id} value={s.id}>{t(s.label)} · {t(s.months)}</option>)}</Select></Field>
        <Field label={tr("State", "राज्य")}><Select value={st} onChange={(e) => setSt(e.target.value)}>{STATES.map((s) => <option key={s} value={s}>{lang === "hi" ? STATE_HI[s] ?? s : s}</option>)}</Select></Field>
        <Field label={tr("Soil type", "मिट्टी का प्रकार")}><Select value={soilType} onChange={(e) => setSoilType(e.target.value)}>{SOIL_TYPES.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}</Select></Field>
        <Field label={tr("Water for irrigation", "सिंचाई का पानी")}><Select value={water} onChange={(e) => setWater(e.target.value)}><option value="assured">{tr("Assured (tubewell, canal)", "पक्का (नलकूप, नहर)")}</option><option value="limited">{tr("Limited", "सीमित")}</option><option value="rainfed">{tr("Rainfed only", "केवल वर्षा")}</option></Select></Field>
        <Field label={tr("Soil pH (optional)", "मिट्टी का pH (वैकल्पिक)")} hint={tr("From your soil report. Leave empty if unknown.", "मिट्टी रिपोर्ट से। पता न हो तो खाली छोड़ें।")}><Input type="number" inputMode="decimal" step="0.1" min="3" max="11" value={ph} onChange={(e) => setPh(e.target.value)} /></Field>
        <Field label={tr("Soil salinity EC, dS/m (optional)", "लवणता EC, dS/m (वैकल्पिक)")}><Input type="number" inputMode="decimal" step="0.1" min="0" value={ec} onChange={(e) => setEc(e.target.value)} /></Field>
        <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" busy={busy}>{tr("Show suitable crops", "उपयुक्त फसलें दिखाएँ")}</Button></div>
      </form>
      {busy && <Spinner label={tr("Checking crops…", "फसलें जाँची जा रही हैं…")} />}
      {err && <Notice tone="bad">{err}</Notice>}
      {res && (
        <div>
          <div className="mb-5 space-y-3">
            <Notice tone="info" title={tr("How specific is this?", "यह कितना विशिष्ट है?")}>{t(res.tierNote)}</Notice>
            {res.missing.length > 0 && <Notice tone="warn" title={tr("Add these for a sharper result", "बेहतर नतीजे के लिए ये जोड़ें")}>{res.missing.map((m) => t(m)).join(", ")}. <Link className="font-bold underline" href="/app/soil/">{tr("Upload a soil report", "मिट्टी रिपोर्ट जोड़ें")}</Link></Notice>}
          </div>
          {grouped.map((g) => (
            <section key={g.k} className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-forest">{t(SUITABILITY_LABEL[g.k])}<Badge tone={TONE[g.k]}>{g.items.length}</Badge></h2>
              <ul className="grid gap-4 lg:grid-cols-2">{g.items.map((it) => <CropCard key={it.crop.id} it={it} season={season} open={open === it.crop.id} toggle={() => setOpen(open === it.crop.id ? null : it.crop.id)} />)}</ul>
            </section>
          ))}
          <p className="text-xs text-muted">{t(res.label)}</p>
        </div>
      )}
    </div>
  );
}

function CropCard({ it, season, open, toggle }: { it: CropAdvice; season: Season; open: boolean; toggle: () => void }) {
  const { t, tr, lang } = useI18n();
  const c = it.crop;
  const sow = c.sowing[season];
  return (
    <li><Panel>
      <div className="flex items-start gap-4">
        <CropGlyph id={c.id} className="size-14 shrink-0 text-forest" />
        <div className="min-w-0 grow">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-extrabold text-forest">{t(c.name)}</h3><Badge tone={TONE[it.suitability]}>{t(SUITABILITY_LABEL[it.suitability])}</Badge></div>
          <p className="num mt-1 text-sm text-muted">{c.durationDays[0]}–{c.durationDays[1]} {tr("days", "दिन")}{sow ? ` · ${tr("sow", "बुवाई")} ${monthRange(sow, lang)}` : ""} · {tr("water need", "पानी की ज़रूरत")}: {c.waterNeed === "high" ? tr("high", "अधिक") : c.waterNeed === "medium" ? tr("medium", "मध्यम") : tr("low", "कम")}</p>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-sm">{it.reasons.slice(1).map((r, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-ok">✓</span><span>{t(r)}</span></li>)}{it.cautions.map((r, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-warn">!</span><span>{t(r)}</span></li>)}</ul>
      <Button variant="ghost" className="mt-2" aria-expanded={open} onClick={toggle}>{open ? tr("Hide details", "विवरण छिपाएँ") : tr("Growth stages, risks and resources", "अवस्थाएँ, जोखिम और संसाधन")}</Button>
      {open && (
        <div className="mt-2 space-y-4 border-t border-hair pt-3 text-sm">
          {c.sowingNote && <p>{t(c.sowingNote)}</p>}
          <div><h4 className="font-bold text-forest">{tr("Water and soil", "पानी और मिट्टी")}</h4><p className="num">{tr("Season water use about", "मौसम में पानी का उपयोग लगभग")} {c.waterMm[0]}–{c.waterMm[1]} mm. {t(c.waterNote)}</p><p>{tr("Preferred soil pH", "पसंदीदा मिट्टी pH")} {c.ph[0]}–{c.ph[1]}.</p></div>
          <div><h4 className="font-bold text-forest">{tr("Fertiliser planning", "खाद की योजना")}</h4><p>{t(c.nutrientNote)}</p><p className="mt-1 text-muted">{tr("KrishiMitra does not set a dose for you. Use your Soil Health Card or state recommendation in the", "कृषिमित्र आपके लिए मात्रा तय नहीं करता। अपना सॉइल हेल्थ कार्ड या राज्य की सिफ़ारिश")} <Link href="/app/fertilizer/" className="font-bold text-green-deep underline">{tr("fertiliser calculator", "खाद कैलकुलेटर")}</Link>.</p></div>
          <div><h4 className="font-bold text-forest">{tr("Growth stages", "वृद्धि की अवस्थाएँ")}</h4><ol className="mt-1 list-decimal space-y-0.5 pl-5">{c.stages.map((s, i) => <li key={i}>{t(s.name)} <span className="num text-muted">({Math.round(s.from * 100)}–{Math.round(s.to * 100)}%)</span></li>)}</ol></div>
          <div><h4 className="font-bold text-forest">{tr("Common risks", "आम जोखिम")}</h4><ul className="mt-1 list-disc space-y-0.5 pl-5">{c.risks.map((r, i) => <li key={i}>{t(r)}</li>)}</ul></div>
          <div><h4 className="font-bold text-forest">{tr("Official resources", "आधिकारिक संसाधन")}</h4><ul className="mt-1 space-y-1">{c.resources.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 font-bold text-green-deep underline">{t(l.label)}<ExternalLink className="size-3.5" aria-hidden /></a></li>)}</ul></div>
        </div>
      )}
    </Panel></li>
  );
}
