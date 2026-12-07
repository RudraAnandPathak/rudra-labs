"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { useWeather } from "../../../lib/client/weather";
import { fmt } from "../../../lib/units";
import { Button, Notice, PageHeader, Panel, Section, Spinner, Stat, Table } from "../../../components/ui";
import { BarsChart, TrendChart } from "../../../components/charts";
import { PlaceSearch } from "../../../components/place-search";
import { WEATHER_CODE_NOTE } from "../../../lib/weather";

const MapPicker = dynamic(() => import("../../../components/map-picker"), { ssr: false, loading: () => <div className="h-[260px] rounded-xl border border-line bg-hair" /> });

export default function WeatherPage() {
  const { state, dispatch } = useStore();
  const { t, tr, lang } = useI18n();
  const [pos, setPos] = useState<{ lat: number; lon: number; place?: string } | null>(null);
  useEffect(() => { if (state.hydrated && state.farm?.lat != null && state.farm.lon != null && !pos) setPos({ lat: state.farm.lat, lon: state.farm.lon, place: state.farm.district || state.farm.name || undefined }); }, [state.hydrated, state.farm, pos]);
  const w = useWeather(pos?.lat ?? null, pos?.lon ?? null, pos?.place);
  const d = w.data;
  const chart = d?.forecast.days.map((x) => ({ date: x.date.slice(5), max: x.tMax ?? NaN, min: x.tMin ?? NaN, rain: x.rainMm ?? 0, et0: x.et0 ?? NaN })) ?? [];
  const stamp = d ? new Date(d.forecast.fetchedAt).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN") : "";

  return (
    <div>
      <PageHeader title={tr("Weather", "मौसम")} intro={tr("A real forecast from Open-Meteo for your farm's location, with the time it was fetched. If the service is down we tell you, we never show made-up weather.", "आपके खेत की जगह के लिए Open-Meteo का असली पूर्वानुमान, उसके लाए जाने के समय के साथ। सेवा बंद हो तो हम बताते हैं, बनावटी मौसम कभी नहीं दिखाते।")}
        actions={pos ? <Button variant="secondary" onClick={() => void w.reload()} busy={w.status === "loading"}><RefreshCw className="size-4" aria-hidden />{tr("Refresh", "ताज़ा करें")}</Button> : undefined} />
      <Section title={tr("Location", "जगह")}>
        <PlaceSearch onPick={(p) => setPos({ lat: p.latitude, lon: p.longitude, place: [p.name, p.state].filter(Boolean).join(", ") })} />
        <div className="mt-3"><MapPicker lat={pos?.lat ?? null} lon={pos?.lon ?? null} height={240} onPick={(lat, lon) => setPos({ lat, lon, place: tr("Selected point", "चुना हुआ बिंदु") })} /></div>
        {pos && state.farm && (state.farm.lat !== pos.lat || state.farm.lon !== pos.lon) && <div className="mt-2"><Button variant="ghost" onClick={() => dispatch({ type: "farm", farm: { ...state.farm!, lat: pos.lat, lon: pos.lon } })}>{tr("Save as my farm location", "इसे अपने खेत की जगह बनाएँ")}</Button></div>}
      </Section>
      {!pos && <Notice tone="info">{tr("Search for your village or tap the map to see the forecast.", "पूर्वानुमान देखने के लिए अपना गाँव खोजें या नक्शे पर टैप करें।")}</Notice>}
      {pos && w.status === "loading" && <Spinner label={tr("Loading forecast…", "पूर्वानुमान लोड हो रहा है…")} />}
      {w.status === "error" && <Notice tone="bad" title={tr("Weather is not available right now", "मौसम अभी उपलब्ध नहीं")}>{w.error} {tr("Try again in a few minutes. For official warnings check IMD (mausam.imd.gov.in).", "कुछ मिनट बाद फिर कोशिश करें। आधिकारिक चेतावनी के लिए IMD (mausam.imd.gov.in) देखें।")}</Notice>}
      {d && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={tr("Forecast period", "पूर्वानुमान अवधि")} value={`${d.forecast.days.length} ${tr("days", "दिन")}`} sub={`${d.forecast.days[0].date} → ${d.forecast.days.at(-1)!.date}`} />
            <Stat label={tr("Total rain", "कुल बारिश")} value={`${fmt(d.summary.rainMm, 1)} mm`} />
            <Stat label={tr("Mean ET0", "औसत ET0")} value={d.summary.meanEt0 === null ? "—" : `${d.summary.meanEt0} mm/d`} sub={tr("evapotranspiration", "वाष्पोत्सर्जन")} />
            <Stat label={tr("Last updated", "अंतिम अपडेट")} value={<span className="text-base">{stamp}</span>} sub={d.forecast.source} />
          </div>
          <Section title={tr("Farm alerts", "खेती की चेतावनियाँ")}>
            {d.alerts.length === 0 ? <Notice tone="ok">{tr("No heat, cold, heavy rain, strong wind or long dry spell in this forecast.", "इस पूर्वानुमान में गर्मी, ठंड, भारी बारिश, तेज़ हवा या लंबा सूखा नहीं है।")}</Notice> : <ul className="space-y-3">{d.alerts.map((a) => <li key={a.kind}><Notice tone={a.severity === "warning" ? "warn" : "info"} title={t(a.title)}><span className="mr-1 inline-flex align-middle"><AlertTriangle className="size-4" aria-hidden /></span>{a.dates.join(", ")}. {t(a.detail)}</Notice></li>)}</ul>}
            <p className="mt-2 text-xs text-muted">{tr("These alerts are simple rules over the forecast, not official IMD warnings.", "ये चेतावनियाँ पूर्वानुमान पर सरल नियम हैं, IMD की आधिकारिक चेतावनी नहीं।")}</p>
          </Section>
          <Section title={tr("Temperature and rain", "तापमान और बारिश")}>
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel><h3 className="mb-2 font-bold text-forest">{tr("Temperature (°C)", "तापमान (°C)")}</h3><TrendChart label={tr("Daily maximum and minimum temperature", "रोज़ का अधिकतम और न्यूनतम तापमान")} data={chart} series={[{ key: "max", name: tr("Maximum", "अधिकतम") }, { key: "min", name: tr("Minimum", "न्यूनतम") }]} unit="°C" /></Panel>
              <Panel><h3 className="mb-2 font-bold text-forest">{tr("Rain (mm)", "बारिश (मिमी)")}</h3><BarsChart label={tr("Daily rain", "रोज़ की बारिश")} data={chart.map((c) => ({ name: c.date, rain: c.rain }))} series={[{ key: "rain", name: tr("Rain", "बारिश") }]} unit="mm" /></Panel>
            </div>
          </Section>
          <Section title={tr("Day by day", "दिन-ब-दिन")}>
            <Table caption={tr("Daily forecast", "रोज़ का पूर्वानुमान")} head={[tr("Date", "तारीख़"), tr("Max °C", "अधिकतम °C"), tr("Min °C", "न्यूनतम °C"), tr("Rain mm", "बारिश मिमी"), tr("Rain chance %", "बारिश की संभावना %"), "ET0 mm", tr("Wind km/h", "हवा किमी/घं")]}
              rows={d.forecast.days.map((x) => [x.date, x.tMax ?? "—", x.tMin ?? "—", x.rainMm ?? "—", x.rainProb ?? "—", x.et0 ?? "—", x.windKmh ?? "—"])} />
            <p className="mt-2 text-xs text-muted">{tr("Source:", "स्रोत:")} <a className="font-bold underline" href={d.forecast.sourceUrl} target="_blank" rel="noopener noreferrer">{d.forecast.source}</a>. {t(WEATHER_CODE_NOTE)}</p>
          </Section>
        </>
      )}
    </div>
  );
}
