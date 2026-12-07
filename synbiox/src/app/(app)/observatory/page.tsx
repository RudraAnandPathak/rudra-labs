"use client";
import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { X } from "lucide-react";
import { Chip, Disclaimer, ErrorState, formatDateTime, LoadingBlock, PageHeader, Panel, PanelTitle, Select, Tabs } from "@/components/ui";
import { WorldMap, countryName, type MapDatum } from "@/components/WorldMap";
import { useApi } from "@/lib/hooks";
import type { IndicatorDef } from "@/lib/types";

interface IndicatorData {
  indicator: IndicatorDef;
  points: { iso3: string; region?: string; year: number; value: number; low?: number | null; high?: number | null }[];
  years: number[];
  whoLastModified: string | null;
  source: { name: string; url: string; dataUrl: string };
  retrievedAt: string;
}
interface ResearchData {
  year: number;
  points: { iso3: string; country: string; count: number | null }[];
  method: string;
  source: { name: string; url: string };
  retrievedAt: string;
}

const LINE_COLORS = ["#00D5FF", "#ffb547", "#3ddc97", "#ff7a90", "#5b8cff", "#e879f9"];

function fmt(v: number, unit = "") {
  const s = Math.abs(v) >= 100 ? v.toLocaleString("en", { maximumFractionDigits: 0 }) : v.toLocaleString("en", { maximumFractionDigits: 1 });
  return unit.startsWith("%") ? `${s}%` : s;
}

function HealthIndicators() {
  const { data: list } = useApi<{ indicators: IndicatorDef[]; source: { name: string; url: string } }>("observatory/indicators");
  const [code, setCode] = useState("WHOSIS_000001");
  const { data, error, loading, reload } = useApi<IndicatorData>("observatory/data", { indicator: code });
  const [year, setYear] = useState<number | null>(null);
  const [region, setRegion] = useState("");
  const [selected, setSelected] = useState<string[]>(["IND", "USA", "NGA"]);

  // Default to the most recent year with broad coverage (at least 60% of the best-covered year).
  const coverage = useMemo(() => {
    const m = new Map<number, number>();
    data?.points.forEach((p) => m.set(p.year, (m.get(p.year) ?? 0) + 1));
    return m;
  }, [data]);
  useEffect(() => {
    if (!data) return;
    const best = Math.max(0, ...coverage.values());
    const yrs = [...coverage.entries()].filter(([, n]) => n >= best * 0.6).map(([y]) => y);
    setYear(yrs.length ? Math.max(...yrs) : data.years[data.years.length - 1] ?? null);
  }, [data, coverage]);

  const regions = useMemo(() => [...new Set((data?.points ?? []).map((p) => p.region).filter(Boolean) as string[])].sort(), [data]);
  const yearPoints = useMemo(() => (data?.points ?? []).filter((p) => p.year === year && (!region || p.region === region)), [data, year, region]);
  const values = useMemo(() => new Map<string, MapDatum>(yearPoints.map((p) => [p.iso3, { value: p.value }])), [yearPoints]);
  const ranked = useMemo(() => [...yearPoints].sort((a, b) => (data?.indicator.higherIsBetter ? b.value - a.value : a.value - b.value)), [yearPoints, data]);
  const series = useMemo(() => {
    if (!data) return [];
    const yrs = [...new Set(data.points.filter((p) => selected.includes(p.iso3)).map((p) => p.year))].sort((a, b) => a - b);
    return yrs.map((y) => {
      const row: Record<string, number | null> = { year: y };
      for (const c of selected) row[c] = data.points.find((p) => p.iso3 === c && p.year === y)?.value ?? null;
      return row;
    });
  }, [data, selected]);

  const ind = data?.indicator ?? list?.indicators.find((i) => i.code === code);
  const categories = useMemo(() => [...new Set((list?.indicators ?? []).map((i) => i.category))], [list]);
  const toggleCountry = (iso3: string) => setSelected((s) => (s.includes(iso3) ? s.filter((x) => x !== iso3) : s.length >= 6 ? s : [...s, iso3]));

  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="lg:col-span-2">
          <Select label="Health indicator" value={code} onChange={(e) => setCode(e.target.value)}>
            {categories.map((c) => (
              <optgroup key={c} label={c}>
                {list!.indicators.filter((i) => i.category === c).map((i) => (
                  <option key={i.code} value={i.code}>{i.label}</option>
                ))}
              </optgroup>
            ))}
            {!list && <option value={code}>Loading indicators…</option>}
          </Select>
        </div>
        <Select label="WHO region" value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">All regions</option>
          {regions.map((r) => <option key={r} value={r}>{r}</option>)}
        </Select>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">Year: <span className="text-white tabular-nums">{year ?? "—"}</span>{year && coverage.get(year) ? <span className="text-muted"> ({coverage.get(year)} countries)</span> : null}</span>
          {data && data.years.length > 0 && (
            <input type="range" min={data.years[0]} max={data.years[data.years.length - 1]} value={year ?? data.years[0]} onChange={(e) => setYear(Number(e.target.value))} className="accent-cyan h-10" aria-label="Year" />
          )}
        </label>
      </div>
      {loading && <LoadingBlock label="Retrieving WHO Global Health Observatory data" lines={6} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && ind && (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
          <div className="flex flex-col gap-6 min-w-0">
            <Panel>
              <PanelTitle aside={<Chip tone="cyan">{ind.unit}</Chip>}>{ind.label}, {year}</PanelTitle>
              <WorldMap values={values} selected={new Set(selected)} onSelect={(i) => toggleCountry(i)} format={(v) => fmt(v, ind.unit)} ariaLabel={`World map of ${ind.label} in ${year}. Data table follows.`} />
              <p className="text-xs text-muted mt-2">Click countries to add them to the trend comparison (up to 6). Colour scale spans the 2nd–98th percentile of values for this year{region ? " and region" : ""}.</p>
            </Panel>
            <Panel>
              <PanelTitle>Trend comparison</PanelTitle>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {selected.map((c, i) => (
                  <span key={c} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs">
                    <span className="h-2 w-2 rounded-full" style={{ background: LINE_COLORS[i] }} />
                    {countryName(c)}
                    <button onClick={() => toggleCountry(c)} aria-label={`Remove ${countryName(c)}`}><X size={11} /></button>
                  </span>
                ))}
              </div>
              {series.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={series} margin={{ left: 0, right: 16, top: 8 }}>
                      <CartesianGrid stroke="#22304f" strokeDasharray="2 4" />
                      <XAxis dataKey="year" stroke="#8793A8" fontSize={11} />
                      <YAxis stroke="#8793A8" fontSize={11} width={48} />
                      <Tooltip contentStyle={{ background: "#101A30", border: "1px solid #22304f", borderRadius: 10, fontSize: 12 }} formatter={(v, n) => [v === null ? "no data" : fmt(Number(v), ind.unit), countryName(String(n))]} />
                      <Legend formatter={(v) => countryName(String(v))} wrapperStyle={{ fontSize: 12 }} />
                      {selected.map((c, i) => (
                        <Line key={c} type="monotone" dataKey={c} stroke={LINE_COLORS[i]} strokeWidth={2} dot={false} connectNulls />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted">Select countries on the map to compare trends.</p>
              )}
            </Panel>
          </div>
          <aside className="flex flex-col gap-6">
            <Panel>
              <PanelTitle>About this dataset</PanelTitle>
              <p className="text-[14px] text-soft/90">{ind.definition}</p>
              <dl className="text-[13px] mt-3 space-y-1.5">
                <div><dt className="inline text-muted">Indicator code: </dt><dd className="inline font-mono text-xs">{ind.code}</dd></div>
                <div><dt className="inline text-muted">Unit: </dt><dd className="inline">{ind.unit}</dd></div>
                {data.whoLastModified && <div><dt className="inline text-muted">WHO last updated: </dt><dd className="inline">{formatDateTime(data.whoLastModified)}</dd></div>}
                <div><dt className="inline text-muted">Retrieved: </dt><dd className="inline">{formatDateTime(data.retrievedAt)}</dd></div>
              </dl>
              <a href={data.source.dataUrl} className="inline-block mt-3 text-sm text-cyan hover:underline" target="_blank" rel="noopener noreferrer">Indicator metadata on WHO GHO</a>
              <p className="text-xs text-muted mt-3">Many values are modelled estimates. Methods change between releases, so compare countries within one indicator and year rather than across indicators.</p>
            </Panel>
            <Panel>
              <PanelTitle aside={<span className="text-xs text-muted">{ind.higherIsBetter ? "highest first" : "lowest first"}</span>}>Country ranking</PanelTitle>
              <ol className="max-h-[520px] overflow-y-auto scrollbar-thin text-[13.5px]">
                {ranked.map((p, i) => (
                  <li key={p.iso3} className="flex items-center justify-between gap-2 py-1.5 border-b border-line/40">
                    <button onClick={() => toggleCountry(p.iso3)} className="text-left text-soft hover:text-cyan">
                      <span className="text-muted tabular-nums w-7 inline-block">{i + 1}</span>
                      {countryName(p.iso3)}
                    </button>
                    <span className="tabular-nums text-white">{fmt(p.value, ind.unit)}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </aside>
        </div>
      )}
    </>
  );
}

function ResearchActivity() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear - 1);
  const { data, error, loading, reload } = useApi<ResearchData>("observatory/research", { year });
  const values = useMemo(() => new Map<string, MapDatum>((data?.points ?? []).filter((p) => p.count !== null).map((p) => [p.iso3, { value: p.count! }])), [data]);
  const ranked = useMemo(() => [...(data?.points ?? [])].filter((p) => p.count !== null).sort((a, b) => b.count! - a.count!), [data]);
  return (
    <>
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <Select label="Publication year" value={String(year)} onChange={(e) => setYear(Number(e.target.value))} className="w-40">
          {Array.from({ length: 10 }, (_, i) => thisYear - 1 - i).map((y) => <option key={y} value={y}>{y}</option>)}
          <option value={thisYear}>{thisYear} (year to date)</option>
        </Select>
        <p className="text-sm text-muted pb-2">Counting 40 research-active countries; the first load for a year can take up to a minute.</p>
      </div>
      {loading && <LoadingBlock label="Counting Europe PMC publications by author affiliation" lines={6} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
          <Panel>
            <PanelTitle aside={<Chip tone="cyan">publications</Chip>}>Biomedical research output, {data.year}</PanelTitle>
            <WorldMap values={values} selected={new Set()} onSelect={() => undefined} format={(v) => v.toLocaleString("en")} ariaLabel={`World map of publication counts by country in ${data.year}`} />
            <p className="text-xs text-muted mt-3">{data.method}</p>
          </Panel>
          <aside className="flex flex-col gap-6">
            <Panel>
              <PanelTitle>Ranking</PanelTitle>
              <ol className="text-[13.5px]">
                {ranked.map((p, i) => (
                  <li key={p.iso3} className="flex justify-between py-1.5 border-b border-line/40">
                    <a href={`/research/?q=${encodeURIComponent(`AFF:"${p.country}"`)}&from=${data.year}-01-01&to=${data.year}-12-31`} className="text-soft hover:text-cyan">
                      <span className="text-muted tabular-nums w-7 inline-block">{i + 1}</span>
                      {p.country}
                    </a>
                    <span className="tabular-nums text-white">{p.count!.toLocaleString("en")}</span>
                  </li>
                ))}
              </ol>
            </Panel>
            <Disclaimer>Publication counts and WHO health indicators come from different sources with different methods. SynBioX shows them separately and never combines them into one score.</Disclaimer>
            <p className="text-xs text-muted">Source: <a className="text-cyan hover:underline" href={data.source.url} target="_blank" rel="noopener noreferrer">{data.source.name}</a>, retrieved {formatDateTime(data.retrievedAt)}.</p>
          </aside>
        </div>
      )}
    </>
  );
}

export default function ObservatoryPage() {
  const [tab, setTab] = useState<"health" | "research">("health");
  return (
    <>
      <PageHeader
        title="Global biomedical observatory"
        description="Country-level health indicators from the WHO Global Health Observatory, and the geography of biomedical research output from Europe PMC. Every view states its source, date and definition."
      />
      <Tabs label="Dataset" value={tab} onChange={setTab} tabs={[{ value: "health", label: "WHO health indicators" }, { value: "research", label: "Research activity" }]} />
      <div className="mt-6">{tab === "health" ? <HealthIndicators /> : <ResearchActivity />}</div>
    </>
  );
}
