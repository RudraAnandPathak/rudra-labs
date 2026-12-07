import { useMemo, useState, type ReactNode } from 'react';
import type { Country, IndicatorDef, IndicatorMeta } from '../../shared/types';
import { indicatorUrl, MAX_COMPARE, PALETTE, registry } from '../lib/data';

export function Panel({ title, sub, actions, children, className = '' }: { title?: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`surface min-w-0 rounded-lg border border-rule ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-rule px-4 py-3">
          <div>{title && <h2 className="text-[1.05rem] font-semibold">{title}</h2>}{sub && <p className="text-sm text-muted">{sub}</p>}</div>
          {actions && <div className="noprint flex gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Loading({ error, what = 'data' }: { error?: string | null; what?: string }) {
  return error
    ? <p role="alert" className="rounded border border-loss/40 bg-loss/5 px-3 py-2 text-sm text-loss">Could not load {what}: {error}. Nothing is shown in its place.</p>
    : <p role="status" className="flex items-center gap-2 text-sm text-muted"><span className="pulse-dot" aria-hidden="true" />Loading {what}…</p>;
}

/** Every chart and table carries this: who published it, where to find it, and how fresh it is. */
export function SourceLine({ ind, meta, iso2 }: { ind: IndicatorDef; meta?: IndicatorMeta; iso2?: string }) {
  return (
    <p className="mt-3 text-xs leading-5 text-muted">
      Source: {registry.source.organisation}, {registry.source.dataset}
      {meta?.sourceOrganization && <> · compiled from {meta.sourceOrganization.split(/[;\n]/)[0].trim()}</>}
      {' · '}<a className="text-cobalt underline underline-offset-2" href={indicatorUrl(ind.code, iso2)} target="_blank" rel="noopener noreferrer">{ind.code}</a>
      {' · '}{registry.source.frequency}, {ind.unit}
      {meta && <> · API last updated {meta.apiLastUpdated}, downloaded {meta.fetchedAt.slice(0, 10)}</>}
    </p>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="lit surface rounded-lg border border-rule px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="num display text-2xl leading-tight">{value}</div>
      {note && <div className="text-xs text-muted">{note}</div>}
    </div>
  );
}

export function CountryPicker({ countries, selected, onChange, max = MAX_COMPARE, label = 'Add a country' }: { countries: Country[]; selected: string[]; onChange: (s: string[]) => void; max?: number; label?: string }) {
  const [q, setQ] = useState('');
  const byIso = useMemo(() => new Map(countries.map((c) => [c.iso3, c])), [countries]);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return countries.filter((c) => !selected.includes(c.iso3) && (c.name.toLowerCase().includes(t) || c.iso3.toLowerCase() === t)).slice(0, 8);
  }, [q, countries, selected]);
  const full = selected.length >= max;
  return (
    <div>
      <div className="flex flex-wrap gap-2" aria-label="Selected countries">
        {selected.map((iso, i) => (
          <span key={iso} className="chip">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            {byIso.get(iso)?.name ?? iso}
            <button type="button" aria-label={`Remove ${byIso.get(iso)?.name ?? iso}`} className="text-muted hover:text-loss" onClick={() => onChange(selected.filter((x) => x !== iso))}>×</button>
          </span>
        ))}
      </div>
      <label className="mt-2 block text-xs font-medium text-muted" htmlFor="cpick">{full ? `Maximum ${max} countries` : label}</label>
      <input id="cpick" className="field w-full max-w-xs" disabled={full} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a country name" autoComplete="off" />
      {matches.length > 0 && (
        <ul className="mt-1 max-w-xs rounded border border-rule bg-panel/70">
          {matches.map((c) => (
            <li key={c.iso3}><button type="button" className="block w-full px-3 py-1.5 text-left text-sm hover:bg-cobalt-wash" onClick={() => { onChange([...selected, c.iso3]); setQ(''); }}>{c.name} <span className="text-muted">{c.iso3}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IndicatorSelect({ id, value, onChange, only }: { id: string; value: string; onChange: (v: string) => void; only?: string[] }) {
  const groups = new Map<string, IndicatorDef[]>();
  for (const i of registry.indicators) if (!only || only.includes(i.id)) groups.set(i.group, [...(groups.get(i.group) ?? []), i]);
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {[...groups.entries()].map(([g, list]) => <optgroup key={g} label={g}>{list.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}</optgroup>)}
    </select>
  );
}
