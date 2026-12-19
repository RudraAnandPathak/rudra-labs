import { useMemo, useState } from "react";
import Chart, { axis } from "./Chart";
import { ErrorState, Loading, Segmented, SourceLine } from "./ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum, fmtP, fmtSigned, fmtTime, KIND_META } from "../lib/format";
import { movingAverage, olsTrend, toDecimal, yearOf } from "../lib/shared/timeseries";
import type { Series } from "../lib/shared/types";
import { buildQuiz, seriesFacts, templateExplanation } from "../lib/shared/student";
import { useStudent } from "../lib/student";
import StudentPanel from "./student/StudentPanel";
import { GlossaryText } from "./student/GlossaryText";

type Range = "all" | 50 | 30 | 10;

interface Props {
  seriesId: string;
  title?: string;
  color?: string;
  height?: number;
  defaultRange?: Range;
  showTrend?: boolean;
  smoothing?: number;          // default moving-average window (points)
  overlay?: "deseasonalized" | "rolling";
  chartType?: "line" | "bar";
  zeroLine?: boolean;
}

export default function SeriesPanel({ seriesId, title, color, height = 300, defaultRange = "all", showTrend = true, smoothing, overlay, chartType = "line", zeroLine }: Props) {
  const st = useAsync(() => api.series(seriesId), [seriesId]);
  const sources = useSources();
  const [range, setRange] = useState<Range>(defaultRange);
  const [smooth, setSmooth] = useState<boolean>(!!smoothing);
  const student = useStudent();

  const view = useMemo(() => {
    if (st.status !== "ready") return null;
    const s: Series = st.data;
    const lastYear = yearOf(s.points[s.points.length - 1][0]);
    const pts = range === "all" ? s.points : s.points.filter(([t]) => yearOf(t) > lastYear - range);
    const xs = pts.map(p => toDecimal(p[0])), ys = pts.map(p => p[1]);
    let trend = null;
    try { if (pts.length >= 3) trend = olsTrend(xs, ys); } catch { trend = null; }
    const win = smoothing ?? 12;
    const ma = smooth ? movingAverage(ys, win) : null;
    const ov = overlay ? (s[overlay] ?? []).filter(([t]) => range === "all" || yearOf(t) > lastYear - (range as number)) : null;
    return { s, pts, trend, ma, ov, win };
  }, [st, range, smooth, smoothing, overlay]);

  const learn = useMemo(() => {
    if (!student.on || st.status !== "ready" || sources.status === "loading") return null;
    const provider = sources.status === "ready" ? sources.data.get(st.data.source)?.provider ?? "" : "";
    try {
      const facts = seriesFacts(st.data, provider);
      return { facts, quiz: buildQuiz(facts, student.lang) };
    } catch { return null; }
  }, [student.on, student.lang, st, sources]);

  if (st.status === "loading") return <div className="card card-pad"><Loading /></div>;
  if (st.status === "error") return <div className="card card-pad"><ErrorState message={st.error} onRetry={st.reload} /></div>;
  if (!view) return null;
  const { s, pts, trend, ma, ov, win } = view;
  const c = color ?? KIND_META[s.kind].color;
  const src = sources.status === "ready" ? sources.data.get(s.source) : undefined;
  const isTime = typeof pts[0][0] === "string";
  const xData = pts.map(p => (isTime ? String(p[0]) : p[0]));

  const series: unknown[] = [{
    name: s.title, type: chartType, data: pts.map(p => p[1]), showSymbol: false, smooth: false,
    lineStyle: { width: 1.5, color: c, opacity: smooth ? 0.45 : 1 }, itemStyle: { color: c },
    areaStyle: chartType === "line" ? { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: c + "33" }, { offset: 1, color: c + "00" }] } } : undefined,
    markLine: zeroLine ? { silent: true, symbol: "none", data: [{ yAxis: 0 }], lineStyle: { color: "#4b6460", type: "dashed" }, label: { show: false } } : undefined,
  }];
  if (ma) series.push({ name: `${win}-point moving average`, type: "line", data: ma, showSymbol: false, lineStyle: { width: 2.5, color: "#e7efe9" } });
  if (ov && ov.length) {
    const m = new Map(ov.map(([t, v]) => [String(t), v]));
    series.push({ name: overlay === "deseasonalized" ? "Seasonally adjusted" : "Rolling yearly average", type: "line", showSymbol: false,
      data: pts.map(p => m.get(String(p[0])) ?? null), connectNulls: true, lineStyle: { width: 2, color: "#e7efe9" } });
  }
  if (showTrend && trend) {
    series.push({ name: "Linear trend", type: "line", showSymbol: false, data: pts.map(p => trend!.intercept + trend!.slope * toDecimal(p[0])), lineStyle: { width: 1.5, type: "dashed", color: "#e6b450" } });
  }

  const option = {
    legend: { show: series.length > 1 },
    grid: { left: 56, right: 16, top: series.length > 1 ? 34 : 18, bottom: 34 },
    tooltip: { trigger: "axis", valueFormatter: (v: number) => (v === null || v === undefined ? "—" : `${fmtNum(v, 3)} ${s.unit}`) },
    xAxis: axis({ type: "category", data: xData, boundaryGap: chartType === "bar", axisLabel: { color: "#82958b", fontSize: 11, formatter: (v: string) => (isTime ? String(v).slice(0, 4) : v) } }),
    yAxis: axis({ type: "value", scale: true, name: s.unit, nameTextStyle: { color: "#82958b", fontSize: 10, align: "left" } }),
    dataZoom: [{ type: "inside", throttle: 50 }],
    series,
  };

  const opts: { value: Range; label: string }[] = [{ value: "all", label: "All" }, { value: 50, label: "50 yr" }, { value: 30, label: "30 yr" }, { value: 10, label: "10 yr" }];
  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-medium text-ink">{title ?? s.title}</h3>
          <p className="mt-0.5 text-xs text-mute">{student.on
            ? <GlossaryText text={`${s.coverage} · ${s.frequency}${s.baseline ? ` · anomaly vs ${s.baseline} baseline` : ""}`} />
            : <>{s.coverage} · {s.frequency}{s.baseline ? ` · anomaly vs ${s.baseline}` : ""}</>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Time period" options={opts} value={range} onChange={setRange} />
          {smoothing !== undefined && (
            <button className={`chip ${smooth ? "chip-on" : ""}`} aria-pressed={smooth} onClick={() => setSmooth(v => !v)}>Smooth</button>
          )}
        </div>
      </div>
      <Chart option={option} height={height} ariaLabel={`${s.title} chart, ${fmtTime(pts[0][0])} to ${fmtTime(pts[pts.length - 1][0])}`} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <Stat label="Latest" value={`${fmtNum(s.summary.latest.v, 3)} ${s.unit}`} sub={fmtTime(s.summary.latest.t)} />
        <Stat label="Change over period" value={`${fmtSigned(pts[pts.length - 1][1] - pts[0][1], 3)}`} sub={`${fmtTime(pts[0][0])} → ${fmtTime(pts[pts.length - 1][0])}`} />
        {trend && <Stat label="Trend per decade" value={fmtSigned(trend.slope * 10, 3)} sub={`95% CI ${fmtSigned(trend.ci95[0] * 10, 3)} to ${fmtSigned(trend.ci95[1] * 10, 3)}`} />}
        {trend && <Stat label="Significance" value={fmtP(trend.pValue)} sub={`R² ${trend.r2.toFixed(2)} · n_eff ${trend.nEff.toFixed(0)}`} />}
      </div>
      {learn && (
        <StudentPanel request={{ kind: "series", id: s.id }} quiz={learn.quiz}
          fallback={() => templateExplanation(learn.facts, student.lang, title)} />
      )}
      <SourceLine source={src} />
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-charcoal/60 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-mute">{label}</p>
      <p className="num mt-0.5 text-sm text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-mute">{sub}</p>}
    </div>
  );
}
