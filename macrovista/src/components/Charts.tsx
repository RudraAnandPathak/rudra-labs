import { useState } from 'react';
import { reducedMotion } from './motion';
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart, Cell } from 'recharts';
import type { Country, IndicatorDef, Point } from '../../shared/types';
import { fmtNumber } from '../../shared/stats';
import { PALETTE, TIP } from '../lib/data';

const axisFmt = (kind: IndicatorDef['kind']) => (v: number) => {
  const a = Math.abs(v);
  if (kind === 'usd') return a >= 1e12 ? `${(v / 1e12).toFixed(0)}T` : a >= 1e9 ? `${(v / 1e9).toFixed(0)}B` : a >= 1e6 ? `${(v / 1e6).toFixed(0)}M` : `${v}`;
  if (kind === 'count') return a >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : a >= 1e6 ? `${(v / 1e6).toFixed(0)}M` : `${v}`;
  if (kind === 'pct') return `${v}%`;
  return `${v}`;
};

export interface LineSeries { iso3: string; pts: Point[] }
export function mergeByYear(list: LineSeries[], from: number, to: number) {
  const rows = new Map<number, Record<string, number>>();
  for (const s of list) for (const [y, v] of s.pts) if (y >= from && y <= to) { const r = rows.get(y) ?? { year: y }; r[s.iso3] = v; rows.set(y, r); }
  return [...rows.values()].sort((a, b) => a.year - b.year);
}

export interface ChartMark { x1: number; x2?: number; label: string }
export function TimeChart({ ind, list, names, from, to, height = 320, log = false, mark }: { ind: IndicatorDef; list: LineSeries[]; names: Record<string, string>; from: number; to: number; height?: number; log?: boolean; mark?: ChartMark }) {
  const data = mergeByYear(list, from, to); const [hidden, setHidden] = useState<Set<string>>(new Set()); const [hi, setHi] = useState<string | null>(null);
  if (!data.length) return <p className="text-sm text-muted">No observations in this range for the selected countries.</p>;
  return (
    <div role="img" aria-label={`${ind.label} over time (${ind.unit}) for ${list.map((s) => names[s.iso3] ?? s.iso3).join(', ')}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#1b2a47" vertical={false} />
          <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} axisLine={false} width={56} tickFormatter={axisFmt(ind.kind)} scale={log ? 'log' : 'auto'} domain={log ? ['auto', 'auto'] : undefined} />
          <Tooltip formatter={(v: number, k: string) => [fmtNumber(v, ind.kind, ind.decimals), names[k] ?? k]} labelFormatter={(y) => `Year ${y}`} contentStyle={TIP} />
          <Legend formatter={(k: string) => <span style={{ opacity: hidden.has(k) ? 0.4 : 1, textDecoration: hidden.has(k) ? 'line-through' : 'none', cursor: 'pointer' }}>{names[k] ?? k}</span>} wrapperStyle={{ fontSize: 13, cursor: 'pointer' }} onClick={(o) => { const k = String(o.dataKey); setHidden((h) => { const n = new Set(h); if (n.has(k)) n.delete(k); else n.add(k); return n; }); }} onMouseEnter={(o) => setHi(String(o.dataKey))} onMouseLeave={() => setHi(null)} />
          {mark && (mark.x2 !== undefined && mark.x2 !== mark.x1 ? <ReferenceArea x1={mark.x1} x2={mark.x2} fill="#f0a020" fillOpacity={0.15} stroke="none" label={{ value: mark.label, fontSize: 11, fill: '#a0adc6', position: 'insideTopLeft' }} /> : <ReferenceLine x={mark.x1} stroke="#f0a020" strokeWidth={2} label={{ value: mark.label, fontSize: 11, fill: '#a0adc6', position: 'insideTopLeft' }} />)}
          {list.map((s, i) => <Line key={s.iso3} type="linear" dataKey={s.iso3} stroke={PALETTE[i % PALETTE.length]} strokeWidth={hi === s.iso3 ? 3.2 : 2} strokeOpacity={hi && hi !== s.iso3 ? 0.25 : 1} hide={hidden.has(s.iso3)} dot={false} connectNulls={false} isAnimationActive={!reducedMotion()} animationDuration={800} animationEasing="ease-out" />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface BarRow { iso3: string; value: number; year: number }
export function BarCompare({ ind, rows, countries }: { ind: IndicatorDef; rows: BarRow[]; countries: Country[] }) {
  const name = (iso: string) => countries.find((c) => c.iso3 === iso)?.name ?? iso;
  const data = rows.map((r) => ({ ...r, label: `${name(r.iso3)} (${r.year})` }));
  return (
    <div role="img" aria-label={`Latest ${ind.label} by country`} style={{ height: Math.max(120, data.length * 44) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid stroke="#1b2a47" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12, fill: '#a0adc6' }} tickFormatter={axisFmt(ind.kind)} />
          <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 12, fill: '#e8edf7' }} tickLine={false} />
          <Tooltip formatter={(v: number) => fmtNumber(v, ind.kind, ind.decimals)} contentStyle={TIP} />
          <Bar dataKey="value" isAnimationActive={!reducedMotion()} animationDuration={700}>{data.map((d, i) => <Cell key={d.iso3} fill={PALETTE[i % PALETTE.length]} />)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
