import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtCompact, fmtInt } from '../lib/format';

const GRID = '#1d2a42';
const AXIS = { stroke: '#2a3858', tick: { fill: '#8a97b1', fontSize: 11 } };
export const COLORS = { cy: '#22d3ee', bl: '#3b82f6', rd: '#f0555f', amber: '#f5b94b', grn: '#34d399', vio: '#a78bfa', mute: '#46557a' };

interface TipProps { active?: boolean; payload?: { name: string; value: number; color?: string; payload?: Record<string, unknown> }[]; label?: string | number }
function Tip({ active, payload, label, fmt }: TipProps & { fmt?: (n: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-ink-line bg-ink-900 px-3 py-2 text-xs shadow-panel">
      <p className="mb-1 font-mono text-ink-mute">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-white">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} aria-hidden />
          {p.name}: <span className="font-mono">{(fmt ?? fmtInt)(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export interface Series { key: string; name: string; color: string }

/** Stacked or grouped columns over a category axis. */
export function Columns({ data, x, series, stacked = false, height = 260, fmt, yFmt }: { data: Record<string, unknown>[]; x: string; series: Series[]; stacked?: boolean; height?: number; fmt?: (n: number) => string; yFmt?: (n: number) => string }) {
  return (
    <div role="img" aria-label={`Chart of ${series.map((s) => s.name).join(', ')}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey={x} {...AXIS} interval="preserveStartEnd" minTickGap={18} />
          <YAxis {...AXIS} tickFormatter={yFmt ?? ((v: number) => fmtCompact(v))} width={44} />
          <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: 'rgba(34,211,238,0.06)' }} />
          {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, color: '#8a97b1' }} />}
          {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [3, 3, 0, 0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Trend({ data, x, series, height = 260, fmt }: { data: Record<string, unknown>[]; x: string; series: Series[]; height?: number; fmt?: (n: number) => string }) {
  return (
    <div role="img" aria-label={`Trend of ${series.map((s) => s.name).join(', ')}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.38} /><stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey={x} {...AXIS} interval="preserveStartEnd" minTickGap={24} />
          <YAxis {...AXIS} tickFormatter={(v: number) => fmtCompact(v)} width={44} />
          <Tooltip content={<Tip fmt={fmt} />} />
          {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, color: '#8a97b1' }} />}
          {series.map((s) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={`url(#g-${s.key})`} isAnimationActive={false} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars for rankings. */
export function HBars({ data, color = COLORS.cy, height, fmt, onPick }: { data: { name: string; count: number; color?: string }[]; color?: string; height?: number; fmt?: (n: number) => string; onPick?: (name: string) => void }) {
  const h = height ?? Math.max(120, data.length * 28 + 20);
  return (
    <div role="img" aria-label="Ranked bar chart" style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" {...AXIS} tickFormatter={(v: number) => fmtCompact(v)} />
          <YAxis type="category" dataKey="name" width={132} {...AXIS} interval={0} tickFormatter={(v: string) => (v.length > 20 ? v.slice(0, 19) + '…' : v)} />
          <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: 'rgba(34,211,238,0.06)' }} />
          <Bar dataKey="count" name="Count" radius={[0, 3, 3, 0]} isAnimationActive={false} onClick={onPick ? (d: { name?: string }) => d.name && onPick(d.name) : undefined} cursor={onPick ? 'pointer' : undefined}>
            {data.map((d) => <Cell key={d.name} fill={d.color ?? color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
