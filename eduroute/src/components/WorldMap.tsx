import { geoNaturalEarth1, geoPath } from "d3-geo";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import { useData } from "./DataContext";
import { useCompare } from "../hooks/useAppState";
import { DEFAULT_UNI_FILTERS, filterUniversities } from "../lib/search";
import { pickLowestAnnual, relevantTuition } from "../lib/tuition";
import { tuitionRange } from "../lib/format";
import { LEVEL_LABEL, LEVELS, type Level } from "../lib/types";

const W = 960, H = 500;
const land = feature(world as any, (world as any).objects.countries) as unknown as GeoJSON.FeatureCollection;
interface View { z: number; cx: number; cy: number }
const FULL: View = { z: 1, cx: W / 2, cy: H / 2 };
const clampView = (v: View): View => { const z = Math.min(12, Math.max(1, v.z)); const hw = W / (2 * z), hh = H / (2 * z); return { z, cx: Math.min(W - hw, Math.max(hw, v.cx)), cy: Math.min(H - hh, Math.max(hh, v.cy)) }; };

export default function WorldMap() {
  const { index } = useData(); const cmp = useCompare();
  const [q, setQ] = useState(""); const [country, setCountry] = useState(""); const [level, setLevel] = useState<"" | Level>(""); const [subject, setSubject] = useState("");
  const [sel, setSel] = useState<string | null>(null); const [view, setView] = useState<View>(FULL);
  const proj = useMemo(() => geoNaturalEarth1().fitSize([W, H], { type: "Sphere" } as any), []); const path = useMemo(() => geoPath(proj), [proj]);
  const filtered = useMemo(() => filterUniversities(index, { ...DEFAULT_UNI_FILTERS, q, countries: country ? [country] : [], level, subject }), [index, q, country, level, subject]);
  const points = useMemo(() => filtered.flatMap((u) => { if (u.lat === null || u.lng === null) return []; const p = proj([u.lng, u.lat]); return p ? [{ u, x: p[0], y: p[1] }] : []; }), [filtered, proj]);
  const noCoords = filtered.length - points.length;
  const countries = useMemo(() => [...new Map(index.data.universities.map((u) => [u.countryCode, u.country])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [index]);
  const filtering = Boolean(q || country || level || subject);
  // Fit the view to the filtered markers so a country or subject filter zooms to where the results are.
  useEffect(() => {
    if (!filtering || points.length === 0) { setView(FULL); return; }
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y); const pad = 60;
    const w = Math.max(80, Math.max(...xs) - Math.min(...xs) + pad * 2), h = Math.max(50, Math.max(...ys) - Math.min(...ys) + pad * 2);
    setView(clampView({ z: Math.min(W / w, H / h), cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2 }));
  }, [filtering, points]);
  useEffect(() => { if (sel && !filtered.some((u) => u.id === sel)) setSel(null); }, [filtered, sel]);
  const vb = { x: view.cx - W / (2 * view.z), y: view.cy - H / (2 * view.z), w: W / view.z, h: H / view.z };
  const r = (n: number) => n / Math.pow(view.z, 0.75);
  const u = sel ? index.universityById.get(sel) : null;
  const zoom = (f: number) => setView((v) => clampView({ ...v, z: v.z * f }));
  const pan = (dx: number, dy: number) => setView((v) => clampView({ ...v, cx: v.cx + (dx * W) / (4 * v.z), cy: v.cy + (dy * H) / (4 * v.z) }));
  const tuition = u ? pickLowestAnnual(relevantTuition(index.tuitionByUni.get(u.id) ?? [], level)).chosen : null;
  const progs = u ? (index.programsByUni.get(u.id) ?? []).length : 0; const sch = u ? (index.scholarshipsByUni.get(u.id) ?? []).length : 0;
  const clear = () => { setQ(""); setCountry(""); setLevel(""); setSubject(""); };
  return (
    <div className="space-y-4">
      <div className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1"><label className="label" htmlFor="mq">Find on the map</label><input id="mq" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="University or city" /></div>
        <div><label className="label" htmlFor="mc">Country</label><select id="mc" className="field" value={country} onChange={(e) => setCountry(e.target.value)}><option value="">All countries</option>{countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
        <div><label className="label" htmlFor="ml">Degree level</label><select id="ml" className="field" value={level} onChange={(e) => setLevel(e.target.value as Level | "")}><option value="">Any</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
        <div><label className="label" htmlFor="ms">Subject area</label><select id="ms" className="field" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Any</option>{index.data.meta.subjectAreas.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><p aria-live="polite" className="text-muted">{filtered.length} universit{filtered.length === 1 ? "y" : "ies"} match{noCoords > 0 ? `; ${noCoords} without coordinates are listed below but not drawn` : ""}.</p>{filtering && <button type="button" className="btn btn-sm" onClick={clear}>Clear filters</button>}</div>
      <div className="panel overflow-hidden">
        <div className="relative">
          <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} role="group" aria-label={`World map with ${points.length} universities`} className="block max-h-[70vh] w-full touch-manipulation bg-[#eef1f8]">
            <path d={path({ type: "Sphere" } as any) ?? ""} fill="#f9fafd" stroke="#c9cfdc" />
            {land.features.map((f, i) => <path key={i} d={path(f) ?? ""} fill="#dfe4ef" stroke="#f9fafd" strokeWidth={0.5 / view.z} />)}
            {points.map(({ u: x, x: px, y: py }) => { const on = sel === x.id; return (
              <g key={x.id} transform={`translate(${px},${py})`} tabIndex={0} role="button" aria-label={`${x.name}, ${x.country}`} aria-pressed={on} onClick={() => setSel(on ? null : x.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(on ? null : x.id); } }} className="cursor-pointer outline-none focus-visible:[&>circle:last-child]:stroke-ink">
                <circle r={r(14)} fill="transparent" /><circle r={on ? r(7) : r(4.5)} fill={on ? "#6a4ce0" : "#2d5be3"} stroke="#fff" strokeWidth={r(1.5)} /></g>); })}
          </svg>
          <div className="absolute right-2 top-2 flex flex-col gap-1" role="group" aria-label="Map zoom">
            <button type="button" className="btn btn-sm !min-h-[40px] !min-w-[40px]" aria-label="Zoom in" onClick={() => zoom(1.6)}><Plus size={16} /></button>
            <button type="button" className="btn btn-sm !min-h-[40px] !min-w-[40px]" aria-label="Zoom out" onClick={() => zoom(1 / 1.6)}><Minus size={16} /></button>
            <button type="button" className="btn btn-sm !min-h-[40px] !min-w-[40px]" aria-label="Reset the map view" onClick={() => setView(FULL)}><RotateCcw size={16} /></button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2 text-xs text-muted"><span>Pan:</span>{([["Left", -1, 0], ["Right", 1, 0], ["Up", 0, -1], ["Down", 0, 1]] as const).map(([l, dx, dy]) => <button key={l} type="button" className="btn btn-sm !min-h-[32px]" onClick={() => pan(dx, dy)} disabled={view.z === 1}>{l}</button>)}<span className="ml-auto">Positions come from Wikidata coordinates (a reference source) and can be approximate.</span></div>
      </div>
      {u ? <section className="panel panel-pad" aria-label="Selected university" aria-live="polite"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-serif text-lg text-ink">{u.name}</p><p className="text-sm text-muted">{[u.city, u.country].filter(Boolean).join(", ")}{u.established ? ` · est. ${u.established}` : ""}</p>
        <p className="mt-1 text-sm text-muted">{progs ? `${progs} programme${progs === 1 ? "" : "s"} recorded` : "No programmes recorded"} · {tuition ? `tuition from ${tuitionRange({ amountMin: tuition.min, amountMax: tuition.min, currency: tuition.currency, period: "year" })}` : "tuition information unavailable"} · {sch} linked scholarship{sch === 1 ? "" : "s"}</p></div>
        <div className="flex flex-wrap gap-2"><Link className="btn btn-primary" to={`/universities/${u.id}`}>Open profile</Link><button type="button" className="btn" disabled={!cmp.has(u.id) && cmp.full} onClick={() => cmp.toggle(u.id)}>{cmp.has(u.id) ? "Remove from compare" : "Add to compare"}</button></div></div></section>
        : <p className="text-sm text-muted">Select a marker, or pick a university from the list below, to see a summary.</p>}
      <section className="panel" aria-label="Matching universities"><div className="panel-pad border-b border-line"><h2 className="text-[1.15rem]">Matching universities</h2></div>
        {filtered.length === 0 ? <p className="p-5 text-sm text-muted">No university matches these filters. Clear a filter to see more.</p> : <ul className="max-h-[360px] overflow-y-auto">{filtered.slice(0, 120).map((x) => <li key={x.id} className="rule-row flex items-center justify-between gap-3 text-sm"><button type="button" className="text-left text-ink hover:underline" onClick={() => setSel(x.id)}>{x.name}<span className="block text-xs text-muted">{[x.city, x.country].filter(Boolean).join(", ")}{x.lat === null ? " · no coordinates" : ""}</span></button><Link to={`/universities/${x.id}`} className="shrink-0 text-xs">Profile</Link></li>)}</ul>}
        {filtered.length > 120 && <p className="border-t border-line px-5 py-2 text-xs text-muted">Showing the first 120. Narrow the filters to see the rest.</p>}</section>
    </div>
  );
}
