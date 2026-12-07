import type { Series } from "../lib/shared/types";

/** Minimal SVG sparkline drawn from real series values (no smoothing, no invented points). */
export default function Sparkline({ data, color = "#3d8bff", width = 140, height = 36, label }: { data: Series; color?: string; width?: number; height?: number; label: string }) {
  if (data.length < 2) return null;
  const xs = data.map(d => d[0]), ys = data.map(d => d[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sx = (x: number) => ((x - x0) / (x1 - x0 || 1)) * (width - 4) + 2;
  const sy = (y: number) => height - 3 - ((y - y0) / (y1 - y0 || 1)) * (height - 6);
  const d = data.map(([x, y], i) => `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join("");
  const last = data[data.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="overflow-visible">
      <path d={`${d}L${sx(last[0])},${height}L${sx(x0)},${height}Z`} fill={color} opacity={0.08} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={sx(last[0])} cy={sy(last[1])} r={2.5} fill={color} />
    </svg>
  );
}
