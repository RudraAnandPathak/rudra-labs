import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Sparkline from "../components/Sparkline";
import { Callout, ErrorState, KindBadge, Loading, Section } from "../components/ui";
import { api, getJson, useAsync } from "../lib/data";
import { fmtNum, fmtSigned, fmtTime, KIND_META } from "../lib/format";
import { NAV } from "../nav";
import type { Indicator, MapLayer, Series, SourceMeta } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));
const SeriesPanel = lazy(() => import("../components/SeriesPanel"));

interface Kpi { key: string; label: string; to: string; series?: string; indicator?: string; digits: number; unit?: string; color?: string; note?: string }

const KPIS: Kpi[] = [
  { key: "temp", label: "Global temperature anomaly", series: "gistemp_global", to: "/climate", digits: 2, note: "Annual mean vs 1951–1980" },
  { key: "co2", label: "Atmospheric CO₂", series: "co2_mlo", to: "/atmosphere", digits: 1, note: "Monthly mean, Mauna Loa" },
  { key: "ch4", label: "Atmospheric methane", series: "ch4_global", to: "/atmosphere", digits: 0, note: "Global monthly mean" },
  { key: "ocean", label: "Ocean surface temperature anomaly", series: "noaa_ocean", to: "/oceans", digits: 2, note: "Annual mean vs 1901–2000" },
  { key: "ice", label: "Arctic sea ice (September)", series: "sea_ice_arctic", to: "/oceans", digits: 2, note: "Annual minimum-month extent" },
  { key: "sea", label: "Global mean sea level", series: "sea_level", to: "/oceans", digits: 0, note: "vs 1993–2008; compilation ends 2020" },
  { key: "forest", label: "World forest area", indicator: "forest_share", to: "/forests", digits: 2, note: "Share of land area (FAO)" },
  { key: "loss", label: "Global tree cover loss", indicator: "tree_cover_loss", to: "/forests", digits: 1, note: "All drivers, annual" },
  { key: "pm", label: "PM2.5 exposure (world)", indicator: "pm25", to: "/atmosphere", digits: 1, note: "Population-weighted annual mean" },
];

type KpiData = { kpi: Kpi; values: number[]; latest: number; latestT: string | number; first: string | number; unit: string; source?: SourceMeta; kind: Series["kind"] };

export default function Overview() {
  const catalog = useAsync(() => api.catalog());
  const layers = useAsync(() => api.layers());
  const kpis = useAsync(async () => {
    const cat = await api.catalog();
    const smap = new Map(cat.sources.map(s => [s.id, s]));
    const out = await Promise.allSettled(KPIS.map(async (k): Promise<KpiData> => {
      if (k.series) {
        const s = await api.series(k.series);
        const vals = s.points.slice(-Math.min(s.points.length, k.series === "sea_ice_arctic" || k.series.startsWith("gistemp") || k.series.startsWith("noaa") ? 60 : 240)).map(p => p[1]);
        return { kpi: k, values: vals, latest: s.summary.latest.v, latestT: s.summary.latest.t, first: s.points[s.points.length - vals.length][0], unit: s.unit, source: smap.get(s.source), kind: s.kind };
      }
      const ind: Indicator = await api.indicator(k.indicator!);
      const w = ind.world;
      if (!w.length) throw new Error("No world aggregate");
      const scale = k.indicator === "tree_cover_loss" ? 1e-6 : 1;
      return { kpi: k, values: w.map(p => p[1] * scale), latest: w[w.length - 1][1] * scale, latestT: w[w.length - 1][0], first: w[0][0],
        unit: k.indicator === "tree_cover_loss" ? "million ha" : ind.unit, source: smap.get(ind.source), kind: ind.kind };
    }));
    return out.map((r, i) => (r.status === "fulfilled" ? r.value : { error: KPIS[i] }));
  });
  const live = useAsync(() => getJson<{ latest: { date: string; value: number }; unit: string; source: string }>("/api/live/co2", { live: true, timeoutMs: 8000 }));

  const fireLayer = layers.status === "ready" ? layers.data.layers.find(l => l.id === "fires" && l.status === "operational") : undefined;
  const fireDate = useMemo(() => {
    if (!fireLayer?.time?.default) return undefined;
    const d = new Date(fireLayer.time.default.slice(0, 10) + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - 1); // the latest day is often still filling in
    return d.toISOString().slice(0, 10);
  }, [fireLayer]);
  const active = useMemo(() => (fireLayer && fireDate ? [{ layer: fireLayer as MapLayer, time: fireDate, opacity: 1 }] : []), [fireLayer, fireDate]);
  const [globeOn] = useState(() => typeof window !== "undefined" && window.innerWidth >= 640);

  const ok = catalog.status === "ready" ? catalog.data.sources.filter(s => s.status === "operational").length : null;
  const total = catalog.status === "ready" ? catalog.data.sources.length : null;
  const layersOk = layers.status === "ready" ? layers.data.layers.filter(l => l.status === "operational").length : null;

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-[1440px] items-center gap-6 px-4 pb-6 pt-10 md:px-8 lg:grid-cols-[1fr_1.05fr] lg:pt-14">
          <div className="relative z-10">
            <p className="eyebrow animate-rise">Global Environmental & Climate Intelligence</p>
            <h1 className="mt-4 animate-rise font-display text-5xl leading-[0.98] text-ink sm:text-6xl xl:text-7xl">
              Understand our planet.<br /><span className="italic text-lime">Track its changes.</span><br />Examine its futures.
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-ink-2 [animation-delay:100ms]">
              TerraPulse brings satellite observations, ground measurements and climate projections from NASA, NOAA, Copernicus, FAO and others into one research workspace – with every number traced to its source and labelled as observed, estimated, modelled or projected.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 [animation-delay:160ms] animate-rise">
              <Link to="/explorer" className="btn-primary">Open Earth Explorer →</Link>
              <Link to="/assistant" className="btn">Ask the research assistant</Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
              <div><dt className="text-[11px] uppercase tracking-wider text-mute">Datasets validated</dt><dd className="num mt-1 text-2xl text-ink">{ok ?? "–"}<span className="text-sm text-mute">/{total ?? "–"}</span></dd></div>
              <div><dt className="text-[11px] uppercase tracking-wider text-mute">Satellite layers</dt><dd className="num mt-1 text-2xl text-ink">{layersOk ?? "–"}</dd></div>
              <div><dt className="text-[11px] uppercase tracking-wider text-mute">Live CO₂ (daily)</dt><dd className="num mt-1 text-2xl text-ink">
                {live.status === "ready" ? <>{live.data.latest.value.toFixed(1)}<span className="text-sm text-mute"> ppm</span></> : <span className="text-sm text-mute">{live.status === "loading" ? "…" : "offline"}</span>}
              </dd>{live.status === "ready" && <p className="text-[10px] text-mute">Mauna Loa · {fmtTime(live.data.latest.date)}</p>}</div>
            </dl>
          </div>
          <div className="relative aspect-square w-full max-w-[680px] justify-self-center lg:justify-self-end">
            <div className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(95,208,214,0.22),transparent_65%)] blur-2xl" />
            {globeOn ? (
              <Suspense fallback={<div className="absolute inset-0 animate-pulse-soft rounded-full bg-forest/40" />}>
                <div className="absolute inset-0 overflow-hidden rounded-full"><MapView globe autoRotate interactive className="h-full w-full" ariaLabel="Rotating globe showing satellite fire detections" active={active} baseDim={0.05} attribution={false} view={{ center: [30, 12], zoom: 1.85 }} /></div>
              </Suspense>
            ) : <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#2c6b4c,#0f2b22_60%,#05090a)]" />}
            {fireDate && (
              <div className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-midnight/85 px-4 py-1.5 text-[11px] text-ink-2 backdrop-blur">
                <span className="mr-2 inline-block h-2 w-2 animate-pulse-soft rounded-full bg-[#e2553f]" />VIIRS NOAA-20 thermal detections · {fmtTime(fireDate)} · NASA GIBS / Blue Marble
              </div>
            )}
          </div>
        </div>
      </section>

      {/* STUDENTS + SPACE */}
      <section className="mx-auto max-w-7xl px-4 pt-2 md:px-8">
        <div className="card flex flex-col gap-4 overflow-hidden border-lime/25 bg-gradient-to-r from-forest/60 via-panel/80 to-panel/80 p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <div>
            <p className="eyebrow">New · for students</p>
            <p className="mt-1 font-display text-2xl text-ink md:text-3xl">Every chart, explained simply – in English or हिंदी.</p>
            <p className="mt-1 max-w-2xl text-sm text-ink-2">Student Mode adds plain-language explanations, tap-to-learn science words and a quick quiz to every chart. And the new Space Observatory shows asteroids, space weather and the satellites that watch our climate.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link to="/learn" className="btn-primary">Start learning →</Link>
            <Link to="/space" className="btn">Explore space</Link>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <Section kicker="Planetary indicators" title="The state of key environmental indicators"
        aside={<p className="max-w-md text-xs text-mute">Latest values from each dataset's most recent release. Dates differ between indicators because sources update on different schedules.</p>}>
        {kpis.status === "loading" && <Loading />}
        {kpis.status === "error" && <ErrorState message={kpis.error} onRetry={kpis.reload} />}
        {kpis.status === "ready" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpis.data.map((d, i) => "error" in d
              ? <div key={i} className="card card-pad text-sm text-mute">{d.error.label}: data unavailable in this build.</div>
              : <KpiCard key={d.kpi.key} d={d} />)}
          </div>
        )}
      </Section>

      <Section kicker="Long-term context" title="Global temperature since 1880">
        <Suspense fallback={<Loading />}><SeriesPanel seriesId="gistemp_global" smoothing={10} zeroLine chartType="bar" /></Suspense>
        <div className="mt-4"><Callout title="Reading anomaly values">Values show the difference from the 1951–1980 average used by NASA GISS. The IPCC assesses 2011–2020 as about 1.09 °C warmer than 1850–1900; that is a different baseline, so the numbers are not directly interchangeable.</Callout></div>
      </Section>

      {/* MODULES */}
      <Section kicker="Research modules" title="Explore the platform">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {NAV.slice(1).map((n, i) => (
            <Link key={n.path} to={n.path} className="card group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-lime/40">
              <span className="font-mono text-[10px] text-mute">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 font-display text-2xl text-ink">{n.label}</h3>
              <p className="mt-1 text-sm text-mute">{n.blurb}</p>
              <span className="absolute right-4 top-4 text-mute transition group-hover:translate-x-0.5 group-hover:text-lime">→</span>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}

function KpiCard({ d }: { d: KpiData }) {
  const c = d.kpi.key === "ice" || d.kpi.key === "forest" ? "#5fd0d6" : KIND_META[d.kind].color;
  const change = d.values.length > 1 ? d.values[d.values.length - 1] - d.values[0] : null;
  return (
    <Link to={d.kpi.to} className="card card-pad group relative block overflow-hidden transition hover:border-lime/40">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-ink-2">{d.kpi.label}</p>
        <KindBadge kind={d.kind} />
      </div>
      <p className="mt-3 font-mono text-[34px] leading-none tabular-nums text-ink">
        {d.kpi.key === "temp" || d.kpi.key === "ocean" ? fmtSigned(d.latest, d.kpi.digits) : fmtNum(d.latest, d.kpi.digits)}
        <span className="ml-1.5 text-sm text-mute">{d.unit.replace(" anomaly", "").replace(" (relative to 1993–2008 mean)", "")}</span>
      </p>
      <p className="mt-1 text-xs text-mute">{d.kpi.note} · <span className="text-ink-2">{fmtTime(d.latestT)}</span></p>
      <Sparkline values={d.values} color={c} className="mt-4" />
      <div className="mt-2 flex items-center justify-between text-[11px] text-mute">
        <span>{d.source?.provider ?? ""}</span>
        {change !== null && <span className="num">Δ {fmtSigned(change, d.kpi.digits)} since {fmtTime(d.first)}</span>}
      </div>
    </Link>
  );
}
