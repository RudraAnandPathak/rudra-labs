import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { degreesLat, degreesLong, eciToGeodetic, gstime, json2satrec, propagate, type SatRec } from "satellite.js";
import { axis } from "../components/Chart";
import { GlossaryText } from "../components/student/GlossaryText";
import Quiz from "../components/student/Quiz";
import StudentPanel, { CapIcon } from "../components/student/StudentPanel";
import { ErrorState, KindBadge, Loading, PageHeader, Section } from "../components/ui";
import { getJson, useAsync } from "../lib/data";
import { apodTemplate } from "../lib/shared/student";
import {
  asteroidNote, asteroidQuiz, fmt1, fmtInt, G_LABEL, kpColor, SAT_NOTE, weatherNote,
  type Apod, type AsteroidWeek, type SatEntry, type SatResponse, type SpaceWeather,
} from "../lib/space";
import { capsClass, useStudent } from "../lib/student";

const Chart = lazy(() => import("../components/Chart"));

function SourceNote({ source, url, note }: { source: string; url: string; note?: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-[11px] text-mute">
      <KindBadge kind="observed" />
      <span>Source: <a className="link" href={url} target="_blank" rel="noopener noreferrer">{source}</a></span>
      {note && <span>· {note}</span>}
    </div>
  );
}

/** Simple-words box used on space cards in Student Mode. */
function SimpleWords({ text, children }: { text: string; children?: React.ReactNode }) {
  const { on, t, lang } = useStudent();
  if (!on) return null;
  return (
    <div lang={lang} className="mt-4 rounded-xl border border-lime/25 bg-gradient-to-br from-forest/50 to-charcoal/40 p-4">
      <p className={`flex items-center gap-2 text-lime ${capsClass(lang)}`}><CapIcon /> {t("inSimpleWords")}</p>
      <p className="mt-2 text-sm leading-relaxed text-ink"><GlossaryText text={text} /></p>
      {children}
    </div>
  );
}

export default function Space() {
  const { on, lang } = useStudent();
  return (
    <div>
      <PageHeader eyebrow="Space Observatory" title={<>Our planet <span className="italic text-lime">in space</span></>}
        intro={on && lang === "hi"
          ? "आज की अंतरिक्ष तस्वीर, इस हफ़्ते पृथ्वी के पास से गुज़रते क्षुद्रग्रह, सूर्य से आने वाला अंतरिक्ष मौसम, और वे उपग्रह जो ऊपर से हमारी जलवायु पर नज़र रखते हैं – सब असली, ताज़ा डेटा से।"
          : "Today's space picture, the asteroids passing Earth this week, space weather from the Sun, and the satellites that watch our climate from above – all from live data by NASA, NOAA and CelesTrak."}>
        <nav aria-label="On this page" className="flex flex-wrap gap-2">
          {[["#apod", lang === "hi" && on ? "आज की तस्वीर" : "Picture of the day"], ["#asteroids", lang === "hi" && on ? "क्षुद्रग्रह" : "Asteroids"], ["#weather", lang === "hi" && on ? "अंतरिक्ष मौसम" : "Space weather"], ["#satellites", lang === "hi" && on ? "उपग्रह" : "Satellites"]].map(([h, l]) => (
            <a key={h} href={h} className="chip">{l}</a>
          ))}
        </nav>
      </PageHeader>
      <ApodSection />
      <AsteroidSection />
      <WeatherSection />
      <SatelliteSection />
    </div>
  );
}

// ------------------------------------------------------------------ APOD
function ApodSection() {
  const st = useAsync(() => getJson<Apod>("/api/space/apod", { timeoutMs: 15000 }));
  const { on, lang } = useStudent();
  const [more, setMore] = useState(false);
  return (
    <Section id="apod" kicker="NASA · daily" title={on && lang === "hi" ? "आज की खगोल तस्वीर" : "Astronomy Picture of the Day"}>
      {st.status === "loading" && <div className="card card-pad"><Loading /></div>}
      {st.status === "error" && <div className="card card-pad"><ErrorState message={st.error} onRetry={st.reload} /></div>}
      {st.status === "ready" && (
        <div className="card card-pad">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div className="overflow-hidden rounded-xl border border-line bg-void">
              {st.data.image
                ? <a href={st.data.image} target="_blank" rel="noopener noreferrer"><img src={st.data.image} alt={st.data.alt} loading="lazy" referrerPolicy="no-referrer" className="max-h-[520px] w-full object-contain" /></a>
                : <div className="flex min-h-[260px] items-center justify-center p-6 text-center text-sm text-mute">Today's entry is a video or interactive media. <a className="link ml-1" href={st.data.page} target="_blank" rel="noopener noreferrer">Open it on NASA →</a></div>}
            </div>
            <div>
              <p className="font-mono text-xs text-mute">{st.data.date}</p>
              <h3 className="mt-1 font-display text-3xl text-ink">{st.data.title}</h3>
              <p className="mt-1 text-xs text-mute">Credit: {st.data.credit}</p>
              <p className={`mt-4 text-sm leading-relaxed text-ink-2 ${more ? "" : "line-clamp-6"}`}>{st.data.explanation}</p>
              <div className="mt-2 flex gap-3 text-xs">
                <button className="link" onClick={() => setMore(m => !m)}>{more ? "Show less" : "Read NASA's full description"}</button>
                <a className="link" href={st.data.page} target="_blank" rel="noopener noreferrer">View on NASA →</a>
              </div>
            </div>
          </div>
          {on && <StudentPanel request={{ kind: "apod", date: st.data.date }} fallback={() => apodTemplate(st.data, lang)} />}
          <SourceNote source={st.data.source} url={st.data.source_url} note="Explanation written by a professional astronomer" />
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ Asteroids
function DistanceScale({ w }: { w: AsteroidWeek }) {
  // Log scale from 0.1 to 300 lunar distances.
  const W = 1000, H = 130, x0 = 40, x1 = 980;
  const lo = Math.log10(0.1), hi = Math.log10(300);
  const X = (ld: number) => x0 + ((Math.log10(Math.min(300, Math.max(0.1, ld))) - lo) / (hi - lo)) * (x1 - x0);
  const ticks = [0.1, 1, 10, 100];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Distance of ${w.count} asteroids from Earth this week, in lunar distances, log scale`}>
      <line x1={x0} x2={x1} y1={70} y2={70} stroke="#26393b" strokeWidth={2} />
      {ticks.map(t => (
        <g key={t}><line x1={X(t)} x2={X(t)} y1={64} y2={76} stroke="#3c5a55" /><text x={X(t)} y={98} textAnchor="middle" fill="#82958b" fontSize={13} fontFamily="JetBrains Mono Variable, monospace">{t} LD</text></g>
      ))}
      <circle cx={x0 - 18} cy={70} r={12} fill="#2c6b9c" /><text x={x0 - 18} y={118} textAnchor="middle" fill="#b9c8bf" fontSize={12}>Earth</text>
      <circle cx={X(1)} cy={70} r={7} fill="#c9c9c0" /><text x={X(1)} y={50} textAnchor="middle" fill="#e7efe9" fontSize={12}>Moon</text>
      {w.asteroids.map(a => {
        const r = Math.max(3, Math.min(10, Math.log10(a.size_max_m + 1) * 3.2));
        const isC = a.id === w.closest;
        return <circle key={a.id} cx={X(a.miss_ld)} cy={70} r={r} fill={a.hazardous ? "#ef7a5f" : isC ? "#b5df63" : "#5fd0d6"} fillOpacity={0.75} stroke="#05090a"><title>{`${a.name}: ${fmt1(a.miss_ld)} lunar distances`}</title></circle>;
      })}
    </svg>
  );
}

function AsteroidSection() {
  const st = useAsync(() => getJson<AsteroidWeek>("/api/space/asteroids", { timeoutMs: 25000 }));
  const { on, lang, t } = useStudent();
  const [quiz, setQuiz] = useState(false);
  const [all, setAll] = useState(false);
  return (
    <Section id="asteroids" kicker="NASA NeoWs · next 7 days" title={on && lang === "hi" ? "इस हफ़्ते पृथ्वी के पास से गुज़रते क्षुद्रग्रह" : "Asteroids passing Earth this week"}>
      {st.status === "loading" && <div className="card card-pad"><Loading /></div>}
      {st.status === "error" && <div className="card card-pad"><ErrorState message={st.error} onRetry={st.reload} /></div>}
      {st.status === "ready" && (() => {
        const w = st.data;
        const c = w.asteroids.find(a => a.id === w.closest)!;
        const b = w.asteroids.find(a => a.id === w.biggest)!;
        const rows = [...w.asteroids].sort((x, y) => x.miss_km - y.miss_km);
        return (
          <div className="card card-pad">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Close approaches" value={String(w.count)} sub={`${w.period.start} → ${w.period.end}`} />
              <Stat label="Closest" value={`${fmt1(c.miss_ld)} LD`} sub={`${c.name} · ${fmtInt(c.miss_km)} km`} />
              <Stat label="Largest (estimated)" value={`${fmtInt(b.size_min_m)}–${fmtInt(b.size_max_m)} m`} sub={b.name} />
            </div>
            <div className="mt-5"><DistanceScale w={w} /></div>
            <p className="text-xs text-mute">Each dot is an asteroid; bigger dots are bigger rocks. 1 LD (lunar distance) = {fmtInt(w.lunar_distance_km)} km, the distance to the Moon. <span className="text-alert">Orange</span> = labelled potentially hazardous.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wider text-mute"><tr className="border-b border-line">
                  <th className="py-2 pr-3 font-normal">Asteroid</th><th className="py-2 pr-3 font-normal">Closest approach (UTC)</th><th className="py-2 pr-3 font-normal">Distance</th><th className="py-2 pr-3 font-normal">Size</th><th className="py-2 pr-3 font-normal">Speed</th><th className="py-2 font-normal">Label</th>
                </tr></thead>
                <tbody>
                  {(all ? rows : rows.slice(0, 8)).map(a => (
                    <tr key={a.id} className="border-b border-line/60">
                      <td className="py-2 pr-3">{a.url ? <a className="link" href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a> : a.name}</td>
                      <td className="num py-2 pr-3 text-ink-2">{a.when}</td>
                      <td className="num py-2 pr-3 text-ink">{fmt1(a.miss_ld)} LD <span className="text-mute">({fmtInt(a.miss_km)} km)</span></td>
                      <td className="num py-2 pr-3 text-ink-2">{fmtInt(a.size_min_m)}–{fmtInt(a.size_max_m)} m</td>
                      <td className="num py-2 pr-3 text-ink-2">{a.speed_kms.toFixed(1)} km/s</td>
                      <td className="py-2 text-xs">{a.hazardous ? <span className="text-alert">Potentially hazardous</span> : <span className="text-mute">–</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 8 && <button className="link mt-2 text-xs" onClick={() => setAll(v => !v)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
            </div>
            <SimpleWords text={asteroidNote(w, lang)}>
              <div className="mt-3">{quiz ? <Quiz key={lang} questions={asteroidQuiz(w, lang)} onClose={() => setQuiz(false)} /> : <button className="btn" onClick={() => setQuiz(true)}>✎ {t("startQuiz")}</button>}</div>
            </SimpleWords>
            <SourceNote source={w.source} url={w.source_url} note={w.note} />
          </div>
        );
      })()}
    </Section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-line bg-charcoal/60 p-4">
      <p className="text-[11px] uppercase tracking-wider text-mute">{label}</p>
      <p className="num mt-1 text-2xl text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-mute">{sub}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ Space weather
function WeatherSection() {
  const st = useAsync(() => getJson<SpaceWeather>("/api/space/weather", { timeoutMs: 15000 }));
  const { on, lang } = useStudent();
  return (
    <Section id="weather" kicker="NOAA SWPC · last 7 days" title={on && lang === "hi" ? "अंतरिक्ष मौसम" : "Space weather"}>
      {st.status === "loading" && <div className="card card-pad"><Loading /></div>}
      {st.status === "error" && <div className="card card-pad"><ErrorState message={st.error} onRetry={st.reload} /></div>}
      {st.status === "ready" && (() => {
        const sw = st.data;
        const option = {
          grid: { left: 40, right: 16, top: 18, bottom: 36 },
          tooltip: { trigger: "axis", valueFormatter: (v: number) => `Kp ${v}` },
          xAxis: axis({ type: "category", data: sw.kp.map(p => p.time), axisLabel: { color: "#82958b", fontSize: 11, formatter: (v: string) => (v.endsWith("T00:00") ? v.slice(5, 10) : "") } }),
          yAxis: axis({ type: "value", min: 0, max: 9, interval: 1, name: "Kp", nameTextStyle: { color: "#82958b", fontSize: 10 } }),
          series: [{ type: "bar", data: sw.kp.map(p => ({ value: p.kp, itemStyle: { color: kpColor(p.kp) } })), barCategoryGap: "15%",
            markLine: { silent: true, symbol: "none", data: [{ yAxis: 5 }], lineStyle: { color: "#e6a050", type: "dashed" }, label: { formatter: "storm level (Kp 5)", color: "#e6a050", fontSize: 10, position: "insideEndTop" } } }],
        };
        return (
          <div className="card card-pad">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Planetary K index now" value={sw.latest.kp.toFixed(2)} sub={`${sw.latest.time.replace("T", " ")} UTC · ${G_LABEL[sw.latest_g].en}`} />
              <Stat label="Highest in last 24 h" value={sw.max24.toFixed(2)} sub={G_LABEL[sw.max24_g].en} />
              <div className="rounded-xl border border-line bg-charcoal/60 p-4">
                <p className="text-[11px] uppercase tracking-wider text-mute">NOAA forecast</p>
                <ul className="mt-1 space-y-0.5 text-sm text-ink-2">
                  {sw.forecast.length ? sw.forecast.map(f => <li key={f.date}><span className="num">{f.date}</span> · {G_LABEL[f.g]?.en ?? `G${f.g}`}</li>) : <li className="text-mute">No forecast available</li>}
                </ul>
              </div>
            </div>
            <div className="mt-4"><Suspense fallback={<Loading />}><Chart option={option} height={240} ariaLabel="Planetary K index every 3 hours for the last 7 days" /></Suspense></div>
            <SimpleWords text={weatherNote(sw, lang)} />
            <SourceNote source={sw.source} url={sw.source_url} note={sw.note} />
          </div>
        );
      })()}
    </Section>
  );
}

// ------------------------------------------------------------------ Satellites
const MAP_W = 1000, MAP_H = 500;
const px = (lon: number) => ((lon + 180) / 360) * MAP_W;
const py = (lat: number) => ((90 - lat) / 180) * MAP_H;

function geoPath(geo: { features: { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] }): string {
  const parts: string[] = [];
  const ring = (r: number[][]) => { if (r.length > 2) parts.push("M" + r.map(([lo, la]) => `${px(lo).toFixed(1)},${py(la).toFixed(1)}`).join("L") + "Z"); };
  for (const f of geo.features) {
    if (!f.geometry) continue;
    if (f.geometry.type === "Polygon") (f.geometry.coordinates as number[][][]).forEach(ring);
    else if (f.geometry.type === "MultiPolygon") (f.geometry.coordinates as number[][][][]).forEach(p => p.forEach(ring));
  }
  return parts.join("");
}

function subPoint(rec: SatRec, d: Date): { lat: number; lon: number; alt: number } | null {
  const pv = propagate(rec, d);
  if (!pv || typeof pv.position !== "object" || !pv.position) return null;
  const g = eciToGeodetic(pv.position, gstime(d));
  return { lat: degreesLat(g.latitude), lon: degreesLong(g.longitude), alt: g.height };
}

function trackPath(rec: SatRec, from: Date, minutes: number): string {
  let d = ""; let prev: number | null = null;
  for (let m = 0; m <= minutes; m += 1) {
    const p = subPoint(rec, new Date(from.getTime() + m * 60000));
    if (!p) continue;
    const jump = prev !== null && Math.abs(p.lon - prev) > 180;
    d += `${d === "" || jump ? "M" : "L"}${px(p.lon).toFixed(1)},${py(p.lat).toFixed(1)}`;
    prev = p.lon;
  }
  return d;
}

function SatelliteSection() {
  const sats = useAsync(() => getJson<SatResponse>("/api/space/satellites", { timeoutMs: 25000 }));
  const geo = useAsync(() => getJson<{ features: { geometry: { type: string; coordinates: number[][][] } }[] }>("/data/geo/countries.geojson"));
  const { on, lang } = useStudent();
  const [now, setNow] = useState(() => new Date());
  const [focus, setFocus] = useState<number>(25544);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 2000); return () => clearInterval(id); }, []);
  const land = useMemo(() => (geo.status === "ready" ? geoPath(geo.data) : ""), [geo.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const recs = useMemo(() => (sats.status === "ready"
    ? sats.data.satellites.map(s => { try { return { s, rec: json2satrec(s.omm as never) }; } catch { return null; } }).filter((x): x is { s: SatEntry; rec: SatRec } => !!x)
    : []), [sats.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const minuteKey = Math.floor(now.getTime() / 60000);
  const focused = recs.find(r => r.s.catnr === focus) ?? recs[0];
  const track = useMemo(() => (focused ? trackPath(focused.rec, new Date(minuteKey * 60000 - 45 * 60000), 135) : ""), [focused, minuteKey]);
  const points = recs.map(r => ({ ...r, p: subPoint(r.rec, now) }));
  const fp = points.find(p => p.s.catnr === focused?.s.catnr)?.p;

  return (
    <Section id="satellites" kicker="CelesTrak · live positions" title={on && lang === "hi" ? "पृथ्वी पर नज़र रखने वाले उपग्रह" : "The satellites watching our planet"}>
      {sats.status === "loading" && <div className="card card-pad"><Loading /></div>}
      {sats.status === "error" && <div className="card card-pad"><ErrorState message={sats.error} onRetry={sats.reload} /></div>}
      {sats.status === "ready" && (
        <div className="card card-pad">
          <div className="relative overflow-hidden rounded-xl border border-line bg-[#071214]">
            <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="block w-full" role="img" aria-label="World map with the current positions of the ISS and Earth-observing satellites">
              {[-60, -30, 0, 30, 60].map(l => <line key={l} x1={0} x2={MAP_W} y1={py(l)} y2={py(l)} stroke="#10252a" />)}
              {[-120, -60, 0, 60, 120].map(l => <line key={l} y1={0} y2={MAP_H} x1={px(l)} x2={px(l)} stroke="#10252a" />)}
              <path d={land} fill="#17302a" stroke="#244538" strokeWidth={0.6} />
              <path d={track} fill="none" stroke="#b5df63" strokeOpacity={0.55} strokeWidth={1.6} strokeDasharray="4 3" />
              {points.map(({ s, p }) => p && (
                <g key={s.catnr} transform={`translate(${px(p.lon)},${py(p.lat)})`} className="cursor-pointer" onClick={() => setFocus(s.catnr)}>
                  <circle r={s.catnr === focused?.s.catnr ? 9 : 6} fill={s.group === "station" ? "#b5df63" : "#5fd0d6"} fillOpacity={0.25} />
                  <circle r={s.catnr === focused?.s.catnr ? 4.5 : 3.2} fill={s.group === "station" ? "#b5df63" : "#5fd0d6"} stroke="#05090a" />
                  <text x={8} y={4} fontSize={12} fill="#e7efe9" stroke="#05090a" strokeWidth={3} paintOrder="stroke">{s.name}</text>
                </g>
              ))}
            </svg>
            {fp && focused && (
              <div className="absolute bottom-2 left-2 rounded-lg border border-line bg-midnight/85 px-3 py-2 text-xs text-ink-2 backdrop-blur">
                <span className="text-ink">{focused.s.name}</span> · {fp.lat.toFixed(1)}°, {fp.lon.toFixed(1)}° · {fmtInt(fp.alt)} km up · <span className="text-mute">dashed line = ground track ±45 min</span>
              </div>
            )}
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sats.data.satellites.map(s => (
              <li key={s.catnr}>
                <button onClick={() => setFocus(s.catnr)} className={`w-full rounded-xl border p-3 text-left transition ${s.catnr === focused?.s.catnr ? "border-lime/60 bg-lime/5" : "border-line hover:border-lime/30"}`}>
                  <span className="flex items-center gap-2 text-sm text-ink"><span className={`h-2 w-2 rounded-full ${s.group === "station" ? "bg-lime" : "bg-cyan"}`} />{s.name}</span>
                  <span className="mt-1 block text-xs text-mute">{on ? <GlossaryText text={s.role} /> : s.role}</span>
                </button>
                {s.link && <Link to={s.link} className="link ml-3 text-[11px]">See its data in TerraPulse →</Link>}
              </li>
            ))}
          </ul>
          {sats.data.missing.length > 0 && <p className="mt-2 text-xs text-mute">Not shown right now (no fresh orbit data): {sats.data.missing.join(", ")}.</p>}
          <SimpleWords text={SAT_NOTE[lang]} />
          <SourceNote source={sats.data.source} url={sats.data.source_url} note={sats.data.note} />
        </div>
      )}
    </Section>
  );
}
