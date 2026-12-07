"use client";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, ReferenceDot } from "recharts";

export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const TICK = { fill: "#55606e", fontSize: 12 };

function Tip({ active, payload, label, unit, fmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      {payload
        .filter((p: any) => p.value != null && !String(p.dataKey).startsWith("_"))
        .map((p: any) => (
          <p key={p.dataKey} className="num flex items-center gap-2 text-ink">
            <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: p.color || p.fill }} />
            {p.name}: {fmt ? fmt(p.value) : p.value} {unit}
          </p>
        ))}
    </div>
  );
}

/** One series of columns. Rounded data end, capped thickness, hairline grid. */
export function ColumnChart({ data, unit, height = 280, highlight, fmt }: { data: { label: string; value: number }[]; unit: string; height?: number; highlight?: string[]; fmt?: (n: number) => string }) {
  return (
    <div style={{ height }} role="img" aria-label={`Column chart of ${unit}. A table with the same figures follows.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: AXIS }} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={TICK} axisLine={false} tickLine={false} width={48} />
          <Tooltip cursor={{ fill: "rgba(37,125,224,0.08)" }} content={<Tip unit={unit} fmt={fmt} />} />
          <Bar dataKey="value" name={unit} fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.label} fill={highlight?.includes(d.label) ? SERIES[1] : SERIES[0]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars, one per category, in a single hue; values at the tip. */
export function HBars({ data, fmt }: { data: { label: string; value: number }[]; fmt: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-3" aria-label="Charges by category">
      {data.map((d, i) => (
        <li key={d.label} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 text-sm">
          <span className="capitalize text-ink">{d.label}</span>
          <span className="h-3 rounded-r-[4px] bg-hair" aria-hidden>
            <span className="block h-3 rounded-r-[4px]" style={{ width: `${Math.max(2, (d.value / max) * 100)}%`, background: SERIES[0] }} />
          </span>
          <span className="num font-medium text-ink">{fmt(d.value)}</span>
          <span className="sr-only">{i + 1}</span>
        </li>
      ))}
    </ul>
  );
}

/** History as columns plus a forecast point with its range. */
export function ForecastChart({ history, forecast, unit }: { history: { label: string; value: number }[]; forecast: { label: string; low: number; mid: number; high: number }; unit: string }) {
  const data = [...history.map((h) => ({ label: h.label, value: h.value, range: null as null | [number, number] })), { label: forecast.label, value: null as number | null, forecastMid: forecast.mid, range: [forecast.low, forecast.high] as [number, number] }];
  return (
    <div style={{ height: 300 }} role="img" aria-label={`History in ${unit} and the forecast for ${forecast.label} with its likely range. Figures are listed below.`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: AXIS }} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={TICK} axisLine={false} tickLine={false} width={48} />
          <Tooltip content={<Tip unit={unit} />} />
          <Area dataKey="range" name="Likely range" stroke="none" fill={SERIES[0]} fillOpacity={0.12} isAnimationActive={false} connectNulls />
          <Line dataKey="value" name="Billed" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 4, fill: SERIES[0], stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} connectNulls={false} />
          <ReferenceDot x={forecast.label} y={forecast.mid} r={6} fill={SERIES[1]} stroke="#fff" strokeWidth={2} ifOverflow="extendDomain" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
