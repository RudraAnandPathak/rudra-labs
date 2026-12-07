import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Chart, { axis } from "../components/Chart";
import { Callout, DeliveryBadge, ErrorState, Loading, PageHeader, Section, Segmented, Select, SourceLine } from "../components/ui";
import { api, download, useAsync } from "../lib/data";
import { analyse, buildPairs } from "../lib/correlation";
import { CATEGORY_META, fmt, fmtP } from "../lib/format";
import { strength, toCsv, type Transform } from "../lib/shared/stats";
import { regionCode } from "../lib/profile";

const REGION_COLORS: Record<string, string> = { EAS: "#2fc4d6", ECS: "#6aa9ff", LCN: "#3ccf91", MEA: "#a48bff", NAC: "#3d8bff", SAS: "#ffb020", SSF: "#ff6b5e" };
const PRESETS: [string, string, Transform, Transform, string][] = [
  ["gdp_pc_ppp", "elec_access", "log10", "linear", "Income vs electricity access"],
  ["elec_access", "internet_users", "linear", "linear", "Electricity vs Internet use"],
  ["urban_pop_share", "water_safely", "linear", "linear", "Urbanisation vs safe water"],
  ["gdp_pc_ppp", "elec_demand_pc", "log10", "log10", "Income vs electricity demand"],
  ["lpi", "container_teu", "linear", "log10", "Logistics vs container traffic"],
];

export default function Correlation() {
  const [params] = useSearchParams();
  const index = useAsync(() => Promise.all([api.indicatorIndex(), api.countries()]));
  const [xId, setX] = useState(params.get("x") ?? "gdp_pc_ppp");
  const [yId, setY] = useState(params.get("y") ?? "elec_access");
  const [tx, setTx] = useState<Transform>("log10");
  const [ty, setTy] = useState<Transform>("linear");
  const [year, setYear] = useState(2023);
  const [maxAge, setMaxAge] = useState(5);
  const [region, setRegion] = useState("all");
  const pair = useAsync(() => Promise.all([api.indicator(xId), api.indicator(yId)]), [xId, yId]);
  const [hi, setHi] = useState<string | null>(null);

  const idx = index.status === "ready" ? index.data[1] : null;
  const cmap = useMemo(() => new Map(idx?.countries.map(c => [c.iso3, c]) ?? []), [idx]);

  const result = useMemo(() => {
    if (pair.status !== "ready" || !idx) return null;
    const [X, Y] = pair.data;
    const isos = idx.countries.filter(c => region === "all" || regionCode(c, idx) === region).map(c => c.iso3);
    const { pairs, dropped } = buildPairs(X, Y, isos, { year, maxAge, tx, ty, maxGap: 3 });
    try { return { X, Y, pairs, dropped, a: analyse(pairs), err: null as string | null }; }
    catch (e) { return { X, Y, pairs, dropped, a: null, err: (e as Error).message }; }
  }, [pair, idx, year, maxAge, tx, ty, region]);

  const option = useMemo(() => {
    if (!result?.a || !idx) return null;
    const { pairs, a, X, Y } = result;
    const outl = new Set(a.outliers.map(o => o.iso));
    const groups = new Map<string, typeof pairs>();
    for (const p of pairs) { const r = regionCode(cmap.get(p.iso), idx) ?? "other"; groups.set(r, [...(groups.get(r) ?? []), p]); }
    const xmin = Math.min(...pairs.map(p => p.x)), xmax = Math.max(...pairs.map(p => p.x));
    const lab = (t: Transform, u: string) => (t === "log10" ? `log₁₀(${u})` : u);
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 44, left: 64, bottom: 52 },
      tooltip: { trigger: "item", formatter: (p: { data: { iso: string; rawX: number; rawY: number; yearX: number; yearY: number } }) => {
        const d = p.data; if (!d?.iso) return "";
        const s = (v: string) => v.replace(/[<>&]/g, "");
        return `<b>${s(cmap.get(d.iso)?.name ?? d.iso)}</b><br/>${s(X.title)}: ${fmt(d.rawX)} (${d.yearX})<br/>${s(Y.title)}: ${fmt(d.rawY)} (${d.yearY})`; } },
      xAxis: axis({ type: "value", scale: true, name: lab(tx, X.unit), nameLocation: "middle", nameGap: 30 }),
      yAxis: axis({ type: "value", scale: true, name: lab(ty, Y.unit) }),
      series: [
        ...[...groups.entries()].map(([r, ps]) => ({
          name: idx.groups.find(g => g.code === r)?.name.trim() ?? "Other", type: "scatter", color: REGION_COLORS[r] ?? "#8592a6",
          data: ps.map(p => ({ value: [p.x, p.y], ...p, symbolSize: p.iso === hi ? 14 : outl.has(p.iso) ? 9 : 7,
            itemStyle: { borderColor: outl.has(p.iso) ? "#f2f5fa" : p.iso === hi ? "#ffb020" : "transparent", borderWidth: p.iso === hi ? 2.5 : 1.2, opacity: 0.85 } })),
        })),
        { name: "OLS fit", type: "line", showSymbol: false, color: "#f2f5fa", lineStyle: { type: "dashed", width: 1.5 }, tooltip: { show: false },
          data: [[xmin, a.reg.intercept + a.reg.slope * xmin], [xmax, a.reg.intercept + a.reg.slope * xmax]] },
      ],
    };
  }, [result, idx, cmap, tx, ty, hi]);

  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorState message={index.error} onRetry={index.reload} />;
  const list = index.data[0];
  const opts = (CATS => CATS.map(c => <optgroup key={c} label={CATEGORY_META[c]?.label ?? c}>{list.filter(i => i.category === c).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>))([...new Set(list.map(i => i.category))]);

  const exportCsv = () => {
    if (!result?.a) return;
    const { a, X, Y, pairs } = result;
    download(`aegisgrid_correlation_${xId}_vs_${yId}.csv`, toCsv([
      ["# AegisGrid Correlation Lab export"], ["# x", X.title, X.unit, X.provider, X.origin_url, `transform=${tx}`], ["# y", Y.title, Y.unit, Y.provider, Y.origin_url, `transform=${ty}`],
      ["# window", `latest value ≤ ${year}`, `max age ${maxAge}`, "max year gap 3", `region=${region}`],
      ["# n", a.n, "pearson_r", a.pearson.r.toFixed(4), "pearson_p", a.pearson.p.toExponential(3), "spearman_rho", a.spearman.r.toFixed(4), "spearman_p", a.spearman.p.toExponential(3)],
      ["# ols", "slope", a.reg.slope.toFixed(6), "intercept", a.reg.intercept.toFixed(6), "r2", a.reg.r2.toFixed(4), "p_slope", a.reg.pSlope.toExponential(3)],
      ["# Correlation does not imply causation."],
      ["iso3", "country", "x_raw", "x_year", "y_raw", "y_year", "x_used", "y_used", "residual", "standardized_residual", "cooks_distance", "outlier"],
      ...pairs.map((p, i) => [p.iso, cmap.get(p.iso)?.name, p.rawX, p.yearX, p.rawY, p.yearY, p.x, p.y, a.reg.residuals[i].toFixed(5), a.reg.standardized[i].toFixed(4), a.reg.cooks[i].toFixed(5), a.outliers.find(o => o.iso === p.iso)?.reason ?? ""]),
    ]));
  };

  const a = result?.a;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 09 · Correlation Lab" title="Correlation Lab" actions={<DeliveryBadge delivery="derived" />}>
        Compare any two indicators across countries. AegisGrid pairs each country's latest values within a window, then reports Pearson and Spearman correlation, a least-squares fit and influential outliers.
      </PageHeader>
      <Callout tone="warn" title="Correlation is not causation">
        Two indicators can move together because both depend on something else (income, geography, history), because of reverse causation, or by chance. Country-level correlations also say nothing certain about individuals or places within countries.
      </Callout>

      <div className="flex flex-wrap gap-2">{PRESETS.map(([x, y, a1, b1, l]) => <button key={l} className="chip" onClick={() => { setX(x); setY(y); setTx(a1); setTy(b1); }}>{l}</button>)}</div>

      <div className="panel panel-pad grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <Select className="xl:col-span-2" label="X axis" value={xId} onChange={setX}>{opts}</Select>
        <Select className="xl:col-span-2" label="Y axis" value={yId} onChange={setY}>{opts}</Select>
        <div><div className="label mb-1">X scale</div><Segmented label="X scale" value={tx} onChange={setTx} options={[{ value: "linear", label: "Linear" }, { value: "log10", label: "Log" }]} /></div>
        <div><div className="label mb-1">Y scale</div><Segmented label="Y scale" value={ty} onChange={setTy} options={[{ value: "linear", label: "Linear" }, { value: "log10", label: "Log" }]} /></div>
        <label className="text-sm text-steel xl:col-span-2">Latest value at or before <span className="num float-right text-amber">{year}</span><input type="range" min={2000} max={2024} value={year} onChange={e => setYear(Number(e.target.value))} className="w-full accent-[#3d8bff]" /></label>
        <label className="text-sm text-steel xl:col-span-2">Maximum data age <span className="num float-right text-amber">{maxAge} yrs</span><input type="range" min={0} max={10} value={maxAge} onChange={e => setMaxAge(Number(e.target.value))} className="w-full accent-[#3d8bff]" /></label>
        <Select className="xl:col-span-2" label="Region" value={region} onChange={setRegion}><option value="all">All countries</option>{idx?.groups.filter(g => REGION_COLORS[g.code]).map(g => <option key={g.code} value={g.code}>{g.name.trim()}</option>)}</Select>
      </div>

      {pair.status === "loading" && <Loading />}
      {pair.status === "error" && <ErrorState message={pair.error} onRetry={pair.reload} />}
      {result && (
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <Section title={`${result.Y.title} vs ${result.X.title}`} kicker={`${result.pairs.length} countries`} aside={a ? <button className="chip" onClick={exportCsv}>CSV results</button> : undefined}>
            {result.err ? <ErrorState message={result.err} /> : option && <Chart option={option} height={460} ariaLabel={`Scatter plot of ${result.Y.title} against ${result.X.title}`} onClick={p => setHi((p as { data?: { iso?: string } }).data?.iso ?? null)} />}
            <p className="mt-2 text-[11px] text-fog">
              Dropped: {result.dropped.missing} without both values in the window, {result.dropped.yearGap} whose two values are more than 3 years apart{result.dropped.nonPositive ? `, ${result.dropped.nonPositive} with values ≤ 0 on a log scale` : ""}. White-ringed points are flagged outliers.
            </p>
            <SourceLine sources={[{ name: result.X.title, provider: result.X.provider, origin_url: result.X.origin_url }, { name: result.Y.title, provider: result.Y.provider, origin_url: result.Y.origin_url }]} />
          </Section>

          {a && (
            <div className="flex flex-col gap-4">
              <Section title="Results" kicker="Calculated in your browser">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="label">Pearson r</dt><dd className="num text-2xl text-snow">{a.pearson.r.toFixed(3)}</dd><dd className="text-[11px] text-fog">{fmtP(a.pearson.p)}</dd></div>
                  <div><dt className="label">Spearman ρ</dt><dd className="num text-2xl text-snow">{a.spearman.r.toFixed(3)}</dd><dd className="text-[11px] text-fog">{fmtP(a.spearman.p)}</dd></div>
                  <div><dt className="label">R²</dt><dd className="num text-xl">{a.reg.r2.toFixed(3)}</dd></div>
                  <div><dt className="label">n</dt><dd className="num text-xl">{a.n}</dd></div>
                  <div className="col-span-2"><dt className="label">OLS fit</dt><dd className="num text-xs text-steel">y = {a.reg.intercept.toPrecision(4)} + {a.reg.slope.toPrecision(4)}·x <span className="text-fog">(slope SE {a.reg.seSlope.toPrecision(3)}, {fmtP(a.reg.pSlope)})</span></dd></div>
                </dl>
                <p className="mt-3 text-sm leading-relaxed text-steel">
                  Across these {a.n} countries the linear association is <b className="text-snow">{strength(a.pearson.r)}</b>{Math.abs(a.spearman.r - a.pearson.r) > 0.15 ? `; the rank correlation (${strength(a.spearman.r)}) differs, suggesting a non-linear or outlier-driven relationship` : ""}.
                  {tx === "log10" || ty === "log10" ? " Values on a log scale: the slope describes change per tenfold change." : ""}
                </p>
                {a.n < 30 && <p className="mt-2 text-xs text-amber">Small sample: estimates are unstable.</p>}
              </Section>
              <Section title="Outliers & influential points" kicker={`|std. residual| > 2.5 or Cook's D > ${(4 / a.n).toFixed(3)}`}>
                {a.outliers.length === 0 ? <p className="text-sm text-fog">None flagged.</p> : (
                  <table className="w-full text-xs">
                    <thead><tr><th className="th">Country</th><th className="th text-right">Std. res.</th><th className="th text-right">Cook's D</th></tr></thead>
                    <tbody>{a.outliers.slice(0, 12).map(o => <tr key={o.iso} className={hi === o.iso ? "bg-volt/10" : ""}><td className="td"><button className="text-left text-steel hover:text-snow" onClick={() => setHi(o.iso)}>{cmap.get(o.iso)?.name}</button><div className="text-[10px] text-fog">{o.reason}</div></td><td className="td num text-right">{o.std.toFixed(2)}</td><td className="td num text-right">{o.cooks.toFixed(3)}</td></tr>)}</tbody>
                  </table>
                )}
                <p className="mt-2 text-[11px] text-fog">Outliers are not errors; they are countries the simple line describes poorly. Check the data year and definitions before drawing conclusions.</p>
              </Section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
