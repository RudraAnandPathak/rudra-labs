import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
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

const AXIS = { axisLine: { lineStyle: { color: "#2b384b" } }, axisTick: { show: false }, axisLabel: { color: "#8592a6", fontFamily: "Geist Mono Variable, monospace", fontSize: 11 }, splitLine: { lineStyle: { color: "#172131" } }, nameTextStyle: { color: "#8592a6", fontSize: 10 } };

export const chartBase = {
  backgroundColor: "transparent",
  textStyle: { fontFamily: "Geist Variable, sans-serif", color: "#c3ccd9" },
  grid: { left: 52, right: 18, top: 28, bottom: 36, containLabel: false },
  tooltip: {
    trigger: "axis", backgroundColor: "rgba(12,17,26,0.97)", borderColor: "#2b384b", borderWidth: 1, padding: [8, 12],
    textStyle: { color: "#f2f5fa", fontSize: 12 }, axisPointer: { lineStyle: { color: "#3d8bff" }, crossStyle: { color: "#3d8bff" } },
  },
  legend: { textStyle: { color: "#c3ccd9", fontSize: 11 }, top: 0, right: 0, icon: "roundRect", itemWidth: 10, itemHeight: 4 },
  xAxis: AXIS, yAxis: AXIS,
};

export function axis(extra: Record<string, unknown> = {}) { return { ...AXIS, ...extra }; }

interface Props { option: EChartsCoreOption; height?: number | string; className?: string; ariaLabel: string; onClick?: (p: unknown) => void }
export interface ChartHandle { toPng: (bg?: string) => string | null; toJpeg: (bg?: string) => string | null }

const Chart = forwardRef<ChartHandle, Props>(function Chart({ option, height = 320, className, ariaLabel, onClick }, ref) {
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
    // Keep the y-axis name clear of a top legend.
    if (o.legend && typeof merged.grid.top === "number" && merged.grid.top < 54) merged.grid = { ...merged.grid, top: 54 };
    inst.current?.setOption(merged as EChartsCoreOption, { notMerge: true });
  }, [option]);

  useImperativeHandle(ref, () => ({
    toPng: (bg = "#ffffff") => inst.current?.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: bg }) ?? null,
    toJpeg: (bg = "#ffffff") => inst.current?.getDataURL({ type: "jpeg", pixelRatio: 2, backgroundColor: bg }) ?? null,
  }), []);

  return <div ref={el} role="img" aria-label={ariaLabel} className={className} style={{ height, width: "100%" }} />;
});
export default Chart;
