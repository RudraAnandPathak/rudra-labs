"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";

export const SERIES = ["#27864a", "#8b6748", "#2f6fa3", "#c4881a", "#a23b72", "#5a6b3a"];
const AXIS = { fontSize: 12, fill: "#4f5b53" };

export function TrendChart({ data, series, unit, label }: { data: Record<string, number | string>[]; series: { key: string; name: string }[]; unit?: string; label: string }) {
  const reduce = useReducedMotion();
  return (
    <figure aria-label={label}>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="#e9eadf" vertical={false} />
            <XAxis dataKey="date" tick={AXIS} tickMargin={6} />
            <YAxis tick={AXIS} width={52} unit={unit ? ` ${unit}` : undefined} />
            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #d9dccf" }} />
            {series.length > 1 && <Legend />}
            {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={SERIES[i]} strokeWidth={2} dot={{ r: 3, stroke: "#fff", strokeWidth: 1 }} isAnimationActive={!reduce} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
export function BarsChart({ data, series, label, unit, layout = "horizontal" }: { data: Record<string, number | string>[]; series: { key: string; name: string }[]; label: string; unit?: string; layout?: "horizontal" | "vertical" }) {
  const reduce = useReducedMotion();
  const vertical = layout === "vertical";
  return (
    <figure aria-label={label}>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout={layout} margin={{ top: 8, right: 12, bottom: 4, left: vertical ? 40 : 0 }}>
            <CartesianGrid stroke="#e9eadf" vertical={vertical} horizontal={!vertical} />
            {vertical ? <><XAxis type="number" tick={AXIS} /><YAxis type="category" dataKey="name" tick={AXIS} width={90} /></> : <><XAxis dataKey="name" tick={AXIS} /><YAxis tick={AXIS} width={52} unit={unit ? ` ${unit}` : undefined} /></>}
            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #d9dccf" }} />
            {series.length > 1 && <Legend />}
            {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={SERIES[i]} radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} stroke="#fff" strokeWidth={2} isAnimationActive={!reduce} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
/** A horizontal gauge for one measured value, with its band edges marked. */
export function Gauge({ position, tone }: { position: number; tone: "good" | "watch" | "bad" | "info" }) {
  const c = { good: "#27864a", watch: "#c4881a", bad: "#a8262a", info: "#1d5a73" }[tone];
  return (
    <div className="relative h-2.5 w-full rounded-full bg-hair" role="img" aria-label={`${Math.round(position * 100)}%`}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(3, position * 100)}%`, background: c }} />
    </div>
  );
}
