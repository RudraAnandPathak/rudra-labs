"use client";
import Link from "next/link";
import { useMemo, useRef } from "react";
import { AlertTriangle, Bug, Calculator, CloudSun, Droplets, FlaskConical, Leaf, Store, Landmark, CalendarDays, Bot, ArrowRight } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { useWeather } from "../../../lib/client/weather";
import { areaInAll, fmt } from "../../../lib/units";
import { cropById } from "../../../lib/data/crops";
import { SOIL_TYPES } from "../../../lib/data/crops";
import { analyzeSoil, type SoilInput } from "../../../lib/soil";
import { generateCalendar } from "../../../lib/calendar";
import { Badge, LinkButton, Notice, PageHeader, Panel, Spinner, Stat } from "../../../components/ui";

const QUICK = [
  { href: "/app/crops/", en: "Crop advisor", hi: "फसल सलाहकार", Icon: Leaf }, { href: "/app/soil/", en: "Soil report", hi: "मिट्टी रिपोर्ट", Icon: FlaskConical },
  { href: "/app/plant/", en: "Plant photo", hi: "पौधे की फ़ोटो", Icon: Bug }, { href: "/app/irrigation/", en: "Irrigation", hi: "सिंचाई", Icon: Droplets },
  { href: "/app/fertilizer/", en: "Fertiliser", hi: "खाद", Icon: Calculator }, { href: "/app/market/", en: "Market prices", hi: "मंडी भाव", Icon: Store },
  { href: "/app/schemes/", en: "Schemes", hi: "योजनाएँ", Icon: Landmark }, { href: "/app/calendar/", en: "Calendar", hi: "कैलेंडर", Icon: CalendarDays }, { href: "/app/assistant/", en: "Ask the AI", hi: "AI से पूछें", Icon: Bot },
];

function Tilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="scene3d" onPointerMove={(e) => { const el = ref.current; if (!el) return; const r = el.getBoundingClientRect(); el.style.transform = `rotateY(${((e.clientX - r.left) / r.width - 0.5) * 6}deg) rotateX(${-((e.clientY - r.top) / r.height - 0.5) * 6}deg)`; }} onPointerLeave={() => { if (ref.current) ref.current.style.transform = ""; }}>
      <div ref={ref} className="card3d h-full">{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const { state } = useStore();
  const { t, tr, lang } = useI18n();
  const farm = state.farm;
  const w = useWeather(farm?.lat ?? null, farm?.lon ?? null, farm?.district || farm?.name || undefined);
  const soil = useMemo(() => (state.soil ? analyzeSoil(state.soil.values as SoilInput) : null), [state.soil]);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = useMemo(() => {
    const out: { date: string; title: string; key: string }[] = [];
    for (const c of state.calendars) {
      try {
        const plan = generateCalendar(c.cropId, c.sowingDate, c.durationDays);
        for (const task of plan.tasks) if (task.date >= today && !c.done.includes(task.id)) out.push({ date: task.date, title: t(task.title), key: `${c.id}-${task.id}` });
      } catch { /* skip an unusable entry */ }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [state.calendars, today, t]);
  if (!state.hydrated) return <Spinner label={tr("Loading…", "लोड हो रहा है…")} />;
  const a = farm ? areaInAll(farm.area) : null;
  const soilLabel = farm ? SOIL_TYPES.find((s) => s.id === farm.soilType) : null;

  return (
    <div>
      <PageHeader title={farm?.name ? tr(`Welcome, ${farm.name}`, `स्वागत है, ${farm.name}`) : tr("Welcome to KrishiMitra", "कृषिमित्र में स्वागत है")}
        intro={tr("Your farm at a glance. Everything here comes from what you entered or from a named live source.", "आपका खेत एक नज़र में। यहाँ सब कुछ आपके दर्ज किए आँकड़ों या बताए गए लाइव स्रोत से है।")} />
      {!farm && <div className="mb-8"><Notice tone="info" title={tr("Start with your farm profile", "पहले अपना खेत प्रोफ़ाइल भरें")}>{tr("Add your state, field size and soil type. It takes a minute, needs no account, and stays on this device.", "अपना राज्य, खेत का आकार और मिट्टी का प्रकार जोड़ें। एक मिनट लगता है, खाता नहीं चाहिए, और यह इसी डिवाइस पर रहता है।")}<div className="mt-3"><LinkButton href="/app/farm/">{tr("Create farm profile", "खेत प्रोफ़ाइल बनाएँ")}</LinkButton></div></Notice></div>}

      <div className="grid gap-5 lg:grid-cols-3">
        <Tilt>
          <Panel className="h-full">
            <h2 className="text-lg font-bold text-forest">{tr("Farm overview", "खेत का अवलोकन")}</h2>
            {farm && a ? (
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-muted">{tr("Location", "स्थान")}</dt><dd className="font-bold">{farm.district ? `${farm.district}, ` : ""}{farm.state}</dd></div>
                <div><dt className="text-muted">{tr("Area", "क्षेत्रफल")}</dt><dd className="num font-bold">{fmt(a.hectare, 2)} ha · {fmt(a.acre, 2)} {tr("acre", "एकड़")}</dd></div>
                <div><dt className="text-muted">{tr("Soil type", "मिट्टी")}</dt><dd className="font-bold">{soilLabel ? t(soilLabel.label) : "—"}</dd></div>
                <div><dt className="text-muted">{tr("Water", "पानी")}</dt><dd className="font-bold">{farm.water === "assured" ? tr("Assured irrigation", "पक्की सिंचाई") : farm.water === "limited" ? tr("Limited", "सीमित") : tr("Rainfed", "वर्षा आधारित")}</dd></div>
              </dl>
            ) : <p className="mt-3 text-sm text-muted">{tr("No farm profile yet.", "अभी खेत प्रोफ़ाइल नहीं है।")}</p>}
            <div className="mt-4"><LinkButton href="/app/farm/" variant="secondary">{farm ? tr("Edit profile", "प्रोफ़ाइल बदलें") : tr("Create profile", "प्रोफ़ाइल बनाएँ")}</LinkButton></div>
          </Panel>
        </Tilt>

        <Panel className="lg:col-span-2">
          <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold text-forest">{tr("Weather", "मौसम")}</h2><Link href="/app/weather/" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-green-deep underline underline-offset-4">{tr("Full forecast", "पूरा पूर्वानुमान")}<ArrowRight className="size-4" aria-hidden /></Link></div>
          {farm?.lat == null || farm?.lon == null ? <p className="mt-3 text-sm text-muted">{tr("Set your farm location on the Farm profile or Weather page to see a live forecast.", "लाइव पूर्वानुमान देखने के लिए खेत प्रोफ़ाइल या मौसम पेज पर खेत की जगह चुनें।")}</p>
            : w.status === "loading" || w.status === "idle" ? <div className="mt-3"><Spinner label={tr("Loading forecast…", "पूर्वानुमान लोड हो रहा है…")} /></div>
            : w.status === "error" ? <div className="mt-3"><Notice tone="warn" title={tr("Forecast unavailable", "पूर्वानुमान उपलब्ध नहीं")}>{w.error}</Notice></div>
            : w.data && (
              <div className="mt-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label={tr("Today max", "आज अधिकतम")} value={`${w.data.forecast.days[0]?.tMax ?? "—"}°C`} />
                  <Stat label={tr("Today min", "आज न्यूनतम")} value={`${w.data.forecast.days[0]?.tMin ?? "—"}°C`} />
                  <Stat label={tr("Rain, 7 days", "बारिश, 7 दिन")} value={`${fmt(w.data.summary.rainMm, 1)} mm`} />
                  <Stat label={tr("ET0 mean", "ET0 औसत")} value={w.data.summary.meanEt0 === null ? "—" : `${w.data.summary.meanEt0} mm/d`} />
                </div>
                <p className="mt-2 text-xs text-muted">{w.data.forecast.source} · {tr("updated", "अपडेट")} {new Date(w.data.forecast.fetchedAt).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")}</p>
              </div>
            )}
        </Panel>

        <Panel>
          <h2 className="text-lg font-bold text-forest">{tr("Alerts", "चेतावनियाँ")}</h2>
          {w.data && w.data.alerts.length > 0 ? <ul className="mt-3 space-y-2">{w.data.alerts.map((al) => <li key={al.kind} className="rounded-lg bg-warn-wash p-3 text-sm"><p className="flex items-center gap-2 font-bold"><AlertTriangle className="size-4" aria-hidden />{t(al.title)}</p><p className="mt-1">{al.dates.join(", ")}</p></li>)}</ul>
            : <p className="mt-3 text-sm text-muted">{w.data ? tr("No farm weather alerts in this forecast.", "इस पूर्वानुमान में खेती की कोई चेतावनी नहीं।") : tr("Alerts appear once a forecast is loaded.", "पूर्वानुमान आने पर चेतावनियाँ दिखेंगी।")}</p>}
        </Panel>

        <Panel>
          <h2 className="text-lg font-bold text-forest">{tr("Soil", "मिट्टी")}</h2>
          {soil && state.soil ? <div className="mt-3 text-sm"><p>{t(soil.summary)}</p>{soil.attention.length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{soil.attention.slice(0, 4).map((r) => <Badge key={r.id} tone="watch">{t(r.name)}</Badge>)}</p>}<p className="mt-2 text-xs text-muted">{tr("Saved", "सहेजा")} {state.soil.savedAt.slice(0, 10)}</p></div>
            : <p className="mt-3 text-sm text-muted">{tr("No soil report saved yet.", "अभी कोई मिट्टी रिपोर्ट सहेजी नहीं है।")}</p>}
          <div className="mt-3"><LinkButton href="/app/soil/" variant="secondary">{tr("Open soil intelligence", "मिट्टी जाँच खोलें")}</LinkButton></div>
        </Panel>

        <Panel>
          <h2 className="text-lg font-bold text-forest">{tr("Market", "मंडी")}</h2>
          <p className="mt-3 text-sm text-muted">{state.imported ? `${state.imported.prices.length} ${tr("prices imported from", "भाव यहाँ से आयात")} ${state.imported.fileName}` : tr("Open Market prices to load live mandi prices, if your administrator has connected the data source, or import a price file.", "लाइव मंडी भाव देखने के लिए मंडी भाव खोलें (यदि प्रशासक ने डेटा स्रोत जोड़ा हो) या भाव की फ़ाइल आयात करें।")}</p>
          <div className="mt-3"><LinkButton href="/app/market/" variant="secondary">{tr("Open market prices", "मंडी भाव खोलें")}</LinkButton></div>
        </Panel>

        <Panel className="lg:col-span-2">
          <h2 className="text-lg font-bold text-forest">{tr("Upcoming activities", "आने वाले काम")}</h2>
          {upcoming.length ? <ul className="mt-3 divide-y divide-hair text-sm">{upcoming.map((u) => <li key={u.key} className="flex items-baseline gap-3 py-2"><span className="num w-24 shrink-0 font-bold text-forest">{u.date}</span><span>{u.title}</span></li>)}</ul>
            : <p className="mt-3 text-sm text-muted">{tr("No tasks scheduled. Create a crop calendar from your sowing date.", "कोई काम तय नहीं। बुवाई की तारीख़ से फसल कैलेंडर बनाएँ।")}</p>}
          <div className="mt-3"><LinkButton href="/app/calendar/" variant="secondary">{tr("Open calendar", "कैलेंडर खोलें")}</LinkButton></div>
        </Panel>

        <Panel>
          <h2 className="text-lg font-bold text-forest">{tr("My crops", "मेरी फसलें")}</h2>
          {farm && farm.crops.length ? <ul className="mt-3 flex flex-wrap gap-2">{farm.crops.map((id) => <li key={id} className="rounded-full bg-leaf-wash px-3 py-1 text-sm font-bold text-forest">{cropById(id) ? t(cropById(id)!.name) : id}</li>)}</ul> : <p className="mt-3 text-sm text-muted">{tr("No crops chosen on the profile.", "प्रोफ़ाइल में कोई फसल नहीं चुनी।")}</p>}
        </Panel>
      </div>

      <h2 className="mb-3 mt-10 text-xl font-bold text-forest">{tr("Quick tools", "त्वरित औज़ार")}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{QUICK.map(({ href, en, hi, Icon }) => <li key={href}><Link href={href} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4 text-sm font-bold text-forest transition-colors hover:border-green hover:bg-leaf-wash"><Icon className="size-5 text-green-deep" aria-hidden />{lang === "hi" ? hi : en}</Link></li>)}</ul>
      <p className="sr-only"><CloudSun aria-hidden /></p>
    </div>
  );
}
