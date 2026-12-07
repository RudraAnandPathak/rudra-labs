import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, HeatmapChart, LineChart, ScatterChart } from "echarts/charts";
import {
  DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, MarkPointComponent,
  TitleComponent, TooltipComponent, VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";

echarts.use([LineChart, BarChart, ScatterChart, HeatmapChart, GridComponent, TooltipComponent, DataZoomComponent, LegendComponent,
  MarkLineComponent, MarkAreaComponent, MarkPointComponent, TitleComponent, VisualMapComponent, CanvasRenderer]);

const AXIS = { axisLine: { lineStyle: { color: "#26393b" } }, axisTick: { show: false }, axisLabel: { color: "#82958b", fontFamily: "JetBrains Mono Variable, monospace", fontSize: 11 }, splitLine: { lineStyle: { color: "#16262a" } } };

export const chartBase = {
  backgroundColor: "transparent",
  textStyle: { fontFamily: "Inter Tight Variable, sans-serif", color: "#b9c8bf" },
  grid: { left: 52, right: 18, top: 28, bottom: 36, containLabel: false },
  tooltip: {
    trigger: "axis", backgroundColor: "rgba(14,23,25,0.96)", borderColor: "#26393b", borderWidth: 1, padding: [8, 12],
    textStyle: { color: "#e7efe9", fontSize: 12 }, axisPointer: { lineStyle: { color: "#3c5a55" }, crossStyle: { color: "#3c5a55" } },
  },
  legend: { textStyle: { color: "#b9c8bf", fontSize: 11 }, top: 0, right: 0, icon: "roundRect", itemWidth: 10, itemHeight: 4 },
  xAxis: AXIS, yAxis: AXIS,
};

export function axis(extra: Record<string, unknown> = {}) { return { ...AXIS, ...extra }; }

interface Props { option: EChartsCoreOption; height?: number | string; className?: string; ariaLabel: string; onClick?: (p: unknown) => void }

export default function Chart({ option, height = 320, className, ariaLabel, onClick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    if (!el.current) return;
    const c = echarts.init(el.current, undefined, { renderer: "canvas" });
    inst.current = c;
    c.on("click", p => clickRef.current?.(p));
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(el.current);
    return () => { ro.disconnect(); c.dispose(); inst.current = null; };
  }, []);

  useEffect(() => {
    const o = option as Record<string, unknown>;
    const merged = { ...chartBase, ...o,
      legend: { ...chartBase.legend, ...(o.legend as object | undefined) },
      tooltip: { ...chartBase.tooltip, ...(o.tooltip as object | undefined) },
      grid: { ...chartBase.grid, ...(o.grid as object | undefined) } };
    inst.current?.setOption(merged as EChartsCoreOption, { notMerge: true });
  }, [option]);

  return <div ref={el} role="img" aria-label={ariaLabel} className={className} style={{ height, width: "100%" }} />;
}
