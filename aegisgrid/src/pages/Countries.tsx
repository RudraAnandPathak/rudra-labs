import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { ExpressionSpecification } from "maplibre-gl";
import Chart, { axis } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import Sparkline from "../components/Sparkline";
import { Callout, EmptyState, ErrorState, InfoTip, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { popupEl } from "../components/mapUtils";
import { api, download, useAsync } from "../lib/data";
import { loadPlants, plantsGeo } from "../lib/geo";
import { CATEGORY_META, FUEL_COLORS, MIX_COLORS, fmt, fmtDate } from "../lib/format";
import { PROFILE_GROUPS, PROFILE_IDS, earlier, indexBy, latest, regionCode } from "../lib/profile";
import { computeAccess } from "../lib/shared/access";
import { toCsv } from "../lib/shared/stats";
import type { CountryIndex, Indicator } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));
const COLORS = ["#3d8bff", "#ffb020", "#3ccf91", "#a48bff", "#ff6b5e", "#2fc4d6"];

export default function Countries() {
  const { iso3 } = useParams();
  const [params, setParams] = useSearchParams();
  const compare = (params.get("compare") ?? "").split(",").filter(s => /^[A-Z]{3}$/.test(s)).slice(0, 6);
  const countries = useAsync(() => api.countries());
  const inds = useAsync(() => api.indicators([...new Set([...PROFILE_IDS, "elec_access", "internet_users", "water_basic", "sanitation_basic", "clean_cooking", "lpi"])]));

  if (countries.status === "loading" || inds.status === "loading") return <Loading />;
  if (countries.status === "error") return <ErrorState message={countries.error} onRetry={countries.reload} />;
  if (inds.status === "error") return <ErrorState message={inds.error} onRetry={inds.reload} />;
  const idx = countries.data, byId = indexBy(inds.data);

  if (iso3) {
    const c = idx.countries.find(x => x.iso3 === iso3.toUpperCase());
    if (!c) return <EmptyState title={`No country with code ${iso3}`}><Link className="link" to="/countries">Back to all countries</Link></EmptyState>;
    return <Profile iso={c.iso3} idx={idx} byId={byId} />;
  }
  return <Compare idx={idx} byId={byId} selected={compare} onChange={v => setParams(v.length ? { compare: v.join(",") } : {})} />;
}

function Profile({ iso, idx, byId }: { iso: string; idx: CountryIndex; byId: Record<string, Indicator> }) {
  const c = idx.countries.find(x => x.iso3 === iso)!;
  const rc = regionCode(c, idx);
  const navigate = useNavigate();
  const mix = useAsync(() => api.energyMix());
  const projects = useAsync(() => api.projects());
  const plants = useAsync(() => loadPlants());
  const access = useMemo(() => computeAccess(idx.countries.map(x => x.iso3), byId, { refYear: 2024 }), [idx, byId]);
  const a = access.find(r => r.iso3 === iso);
  const ranked = access.filter(r => r.score !== null).length;

  const myPlants = useMemo(() => (plants.status === "ready" ? plants.data.plants.filter(p => p.iso3 === iso) : []), [plants, iso]);
  const plantOverlay = useMemo(() => myPlants.length ? [{ id: "plants", type: "circle" as const, data: plantsGeo(myPlants),
    color: ["match", ["get", "fuel"], ...Object.entries(FUEL_COLORS).flat(), "#6f7a8c"] as unknown as ExpressionSpecification,
    radius: ["interpolate", ["linear"], ["sqrt", ["get", "mw"]], 3, 2, 70, 9] as ExpressionSpecification, opacity: 0.85 }] : [], [myPlants]);

  const mixRow = useMemo(() => {
    if (mix.status !== "ready") return null;
    const d = mix.data.data[iso];
    if (!d) return null;
    const y = Object.keys(d).sort().pop()!;
    const vals = d[y], tot = vals.reduce<number>((s, v) => s + (v ?? 0), 0);
    return { year: y, parts: mix.data.sources.map((s, i) => ({ s, v: vals[i] ?? 0, pct: tot ? ((vals[i] ?? 0) / tot) * 100 : 0 })).filter(p => p.v > 0), total: tot };
  }, [mix, iso]);

  const myProjects = projects.status === "ready" ? projects.data.projects.filter(p => p.iso3 === iso) : [];

  const exportCsv = () => download(`aegisgrid_${iso}_profile.csv`, toCsv([
    ["iso3", "country", "indicator", "unit", "value", "year", "value_10y_earlier", "year_10y_earlier", "world_value", "world_year", "source", "source_url", "collected"],
    ...PROFILE_IDS.map(id => { const ind = byId[id]; const l = latest(ind?.data[iso]); const e = l ? earlier(ind.data[iso], l.year) : null; const w = latest(ind?.groups.WLD);
      return [iso, c.name, ind?.title, ind?.unit, l?.value, l?.year, e?.value, e?.year, w?.value, w?.year, ind?.provider, ind?.origin_url, ind?.collected_at]; }),
  ]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker={`Module 07 · Country profile · ${iso}`} title={c.name}
        actions={<><Link className="btn" to={`/countries?compare=${iso}`}>Compare</Link><Link className="btn" to={`/reports?c=${iso}`}>Build report</Link><button className="btn" onClick={exportCsv}>CSV</button></>}>
        {c.region} · {c.income}{c.capital ? ` · Capital: ${c.capital}` : ""}
      </PageHeader>
      <div className="max-w-sm"><CountryPicker single countries={idx.countries} value={[iso]} onChange={v => v[0] && navigate(`/countries/${v[0]}`)} label="Switch country" /></div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-6">
          {PROFILE_GROUPS.map(g => (
            <Section key={g.category} title={g.label} kicker={g.category === "context" ? "Context indicators" : "Infrastructure indicators"}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr><th className="th">Indicator</th><th className="th text-right">Latest</th><th className="th">Year</th><th className="th text-right">~10 years earlier</th><th className="th text-right">{rc ? "Region" : ""}</th><th className="th text-right">World</th><th className="th">Trend</th></tr></thead>
                  <tbody>{g.ids.map(id => {
                    const ind = byId[id]; if (!ind) return null;
                    const s = ind.data[iso], l = latest(s), e = l ? earlier(s, l.year) : null, w = latest(ind.groups.WLD), r = rc ? latest(ind.groups[rc]) : null;
                    return (
                      <tr key={id}>
                        <td className="td"><span className="text-steel">{ind.title}</span><InfoTip text={`${ind.description} Unit: ${ind.unit}. ${ind.limitations[0] ?? ""}`} /><div className="text-[10px] text-fog">{ind.unit}</div></td>
                        <td className="td num text-right text-snow">{l ? fmt(l.value) : <span className="text-fog">no data</span>}</td>
                        <td className="td num text-fog">{l ? <span className={l.year < 2019 ? "text-amber" : ""}>{l.year}</span> : ""}</td>
                        <td className="td num text-right text-fog">{e ? `${fmt(e.value)} (${e.year})` : "—"}</td>
                        <td className="td num text-right text-fog">{r ? fmt(r.value) : "—"}</td>
                        <td className="td num text-right text-fog">{w ? fmt(w.value) : "—"}</td>
                        <td className="td">{s && s.length > 2 ? <Sparkline data={s.filter(([y]) => y >= 2000)} width={90} height={22} color={CATEGORY_META[ind.category]?.color} label={`${ind.title} trend`} /> : null}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-fog">Amber years are older than 2019. Region and world values are published aggregates. Sources: {[...new Set(g.ids.map(id => byId[id]?.provider).filter(Boolean))].join("; ")}.</p>
            </Section>
          ))}
        </div>

        <div className="flex flex-col gap-6">
          <section className="panel overflow-hidden" aria-label={`Map of ${c.name}`}>
            <div className="relative h-[300px]">
              <Suspense fallback={<Loading label="Loading map" />}>
                <MapView className="absolute inset-0" ariaLabel={`Map of ${c.name} with listed power plants`} selectedIso={iso} fitBounds={c.bbox ?? null} overlays={plantOverlay}
                  popup={h => popupEl(String(h.properties.name), [["Fuel", String(h.properties.fuel)], ["Capacity", `${fmt(Number(h.properties.mw))} MW`], ["Commissioned", h.properties.year as number | null]])} />
              </Suspense>
            </div>
            <p className="p-3 text-[11px] text-fog">{myPlants.length} power plants ≥10 MW listed in WRI GPPD (2021). {c.in_map ? "" : "This economy is too small to appear in the 1:10m boundary layer."}</p>
          </section>

          <Section title="Accessibility index" kicker="Experimental · AegisGrid">
            {a && a.score !== null ? (
              <>
                <div className="flex items-baseline gap-3"><span className="num text-4xl text-amber">{fmt(a.score)}</span><span className="text-sm text-fog">/ 100 · rank {a.rank} of {ranked}</span></div>
                <div className="mt-1 text-xs text-fog">Coverage {Math.round(a.coverage * 100)}% · confidence {a.confidence} · oldest input {a.oldestYear}</div>
                <ul className="mt-3 flex flex-col gap-1 text-xs">{a.components.map(k => <li key={k.id} className="flex justify-between"><span className="text-steel">{k.label}</span><span className="num text-fog">{k.score === null ? "missing" : `${fmt(k.score)} (${k.year})`}</span></li>)}</ul>
              </>
            ) : <p className="text-sm text-fog">Not enough recent indicators to compute the index ({a?.available ?? 0} of 6 available; 4 needed).</p>}
            <Link className="link mt-3 inline-block text-sm" to={`/access?c=${iso}`}>Adjust weights in the Accessibility Index →</Link>
          </Section>

          <Section title="Electricity mix" kicker="Ember · EI via OWID">
            {mixRow ? (
              <>
                <div className="flex h-3 overflow-hidden rounded">{mixRow.parts.map(p => <div key={p.s} style={{ width: `${p.pct}%`, background: MIX_COLORS[p.s] }} title={`${p.s}: ${fmt(p.pct)}%`} />)}</div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">{mixRow.parts.sort((x, y) => y.pct - x.pct).map(p => <li key={p.s} className="flex justify-between"><span className="flex items-center gap-1.5 text-steel"><span className="h-2 w-2 rounded-full" style={{ background: MIX_COLORS[p.s] }} />{p.s.replace("_", " ")}</span><span className="num text-fog">{fmt(p.pct)}%</span></li>)}</ul>
                <p className="mt-2 text-[11px] text-fog">{mixRow.year}, total {fmt(mixRow.total)} TWh.</p>
              </>
            ) : <p className="text-sm text-fog">No generation-mix data for {c.name}.</p>}
          </Section>

          <Section title="World Bank infrastructure projects" kicker="Since 2015 + pipeline">
            {projects.status === "loading" ? <Loading /> : myProjects.length === 0 ? <p className="text-sm text-fog">None in the tracker. This does not mean no infrastructure investment – only that none is World Bank-financed in this dataset.</p> : (
              <>
                <div className="text-sm text-steel">{myProjects.length} projects · US$ {fmt(myProjects.reduce((s, p) => s + (p.commitment_usd ?? 0), 0))} committed</div>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs">{myProjects.slice(0, 6).map(p => <li key={p.id}><a className="link" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> <span className="text-fog">· {p.status} · {p.approved?.slice(0, 4) ?? "pipeline"}</span></li>)}</ul>
                <Link className="link mt-2 inline-block text-sm" to="/projects">Open tracker →</Link>
              </>
            )}
          </Section>
          <SourceLine sources={[]} extra={`Indicator data collected ${fmtDate(byId.elec_access?.collected_at)}.`} />
        </div>
      </div>
    </div>
  );
}

function Compare({ idx, byId, selected, onChange }: { idx: CountryIndex; byId: Record<string, Indicator>; selected: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState("");
  const [chartId, setChartId] = useState("elec_access");
  const name = (iso: string) => idx.countries.find(c => c.iso3 === iso)?.name ?? iso;
  const list = idx.countries.filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  const ind = byId[chartId];

  const option = useMemo(() => {
    if (!ind || !selected.length) return null;
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 40, left: 56 }, tooltip: { trigger: "axis", valueFormatter: (v: number) => `${fmt(v, 2)} ${ind.unit}` },
      xAxis: axis({ type: "value", min: "dataMin", max: "dataMax", axisLabel: { ...axis().axisLabel, formatter: String } }),
      yAxis: axis({ type: "value", name: ind.unit, scale: true }),
      series: selected.map((iso, i) => ({ name: name(iso), type: "line", showSymbol: false, color: COLORS[i], data: ind.data[iso] ?? [] })),
    };
  }, [ind, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportCsv = () => download(`aegisgrid_compare_${selected.join("-")}.csv`, toCsv([
    ["indicator", "unit", ...selected.flatMap(i => [`${i}_value`, `${i}_year`]), "source"],
    ...PROFILE_IDS.map(id => { const d = byId[id]; return [d?.title, d?.unit, ...selected.flatMap(i => { const l = latest(d?.data[i]); return [l?.value, l?.year]; }), d?.provider]; }),
  ]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 07 · Country profiles" title="Country profiles & comparison">
        Open a profile for any of {idx.countries.length} economies, or compare up to six side by side. Values are each country's latest reported year, which can differ between countries – the year is always shown.
      </PageHeader>

      <Section title="Compare countries" kicker="Up to 6" aside={selected.length > 0 ? <button className="chip" onClick={exportCsv}>CSV</button> : undefined}>
        <div className="max-w-2xl"><CountryPicker countries={idx.countries} value={selected} onChange={onChange} max={6} label="Countries to compare" /></div>
        {selected.length === 0 ? <div className="mt-4"><EmptyState title="Choose two or more countries">Try India, Brazil and Nigeria.</EmptyState><div className="mt-3 flex flex-wrap gap-2">{[["IND", "BRA", "NGA"], ["DEU", "FRA", "GBR"], ["KEN", "ETH", "TZA", "UGA"]].map(s => <button key={s.join()} className="chip" onClick={() => onChange(s)}>{s.map(name).join(" · ")}</button>)}</div></div> : (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr><th className="th">Indicator</th>{selected.map((iso, i) => <th key={iso} className="th text-right"><Link to={`/countries/${iso}`} style={{ color: COLORS[i] }} className="hover:underline">{name(iso)}</Link></th>)}</tr></thead>
                <tbody>
                  {PROFILE_GROUPS.map(g => [
                    <tr key={g.category}><td colSpan={selected.length + 1} className="label border-t border-rule px-3 pb-1 pt-4">{g.label}</td></tr>,
                    ...g.ids.map(id => {
                      const d = byId[id]; if (!d) return null;
                      const vals = selected.map(iso => latest(d.data[iso]));
                      const nums = vals.filter(Boolean).map(v => v!.value);
                      const best = d.higher_is === "better" ? Math.max(...nums) : d.higher_is === "worse" ? Math.min(...nums) : NaN;
                      return (
                        <tr key={id} className={chartId === id ? "bg-volt/5" : ""}>
                          <td className="td"><button className="text-left text-steel hover:text-snow" onClick={() => setChartId(id)}>{d.title}</button><div className="text-[10px] text-fog">{d.unit}</div></td>
                          {vals.map((v, i) => <td key={i} className="td num text-right">{v ? <><span className={v.value === best && nums.length > 1 ? "text-ok" : "text-snow"}>{fmt(v.value)}</span><span className={`ml-1 text-[10px] ${v.year < 2019 ? "text-amber" : "text-fog"}`}>{v.year}</span></> : <span className="text-fog">—</span>}</td>)}
                        </tr>
                      );
                    }),
                  ])}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-fog">Green marks the most favourable value where a direction is meaningful. Click an indicator to chart it.</p>
            {option && ind && <div className="mt-5"><div className="mb-2 font-medium">{ind.title} <span className="text-xs text-fog">· {ind.provider}</span></div><Chart option={option} height={300} ariaLabel={`${ind.title} over time for selected countries`} /></div>}
            <SourceLine sources={ind ? [{ name: ind.title, provider: ind.provider, origin_url: ind.origin_url, collected_at: ind.collected_at, delivery: "snapshot" }] : []} />
          </>
        )}
      </Section>

      <Section title="All countries" kicker={`${idx.countries.length} economies`}>
        <input className="field mb-3 max-w-sm" aria-label="Filter countries" placeholder="Filter by name" value={q} onChange={e => setQ(e.target.value.slice(0, 60))} />
        <ul className="grid gap-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {list.map(c => <li key={c.iso3}><Link to={`/countries/${c.iso3}`} className="flex justify-between rounded px-2 py-1 text-sm text-steel hover:bg-panel-2 hover:text-snow"><span className="truncate">{c.name}</span><span className="num text-[10px] text-fog">{c.iso3}</span></Link></li>)}
        </ul>
      </Section>
      <Callout title="Comparing across countries">National statistics differ in definitions, survey years and methods. Compare values from similar years where possible, and read the indicator notes.</Callout>
    </div>
  );
}
