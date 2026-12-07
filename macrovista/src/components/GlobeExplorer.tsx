import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { fmtNumber, latest } from '../../shared/stats';
import { formatUsdThousand, partnerBreakdown, partnerYears } from '../../shared/trade';
import { indicatorById, useCountries, useMap, useSeriesMany } from '../lib/data';
import { useTrade } from '../lib/trade';
import { Globe, type Route } from './Globe';
import { Loading } from './ui';

const TOP = 5;
export type { Route };
/** The globe plus the facts behind what it draws: arcs are the selected country's largest reported goods-trade partners. */
export function useGlobeData(iso: string) {
  const shapes = useMap(); const countries = useCountries(); const trade = useTrade(iso); const s = useSeriesMany(['growth', 'inflation', 'gdp']);
  const c = countries.data?.find((x) => x.iso3 === iso); const name = (i: string) => countries.data?.find((x) => x.iso3 === i)?.name ?? i;
  const t = trade.data; const py = t ? partnerYears(t).at(-1) : undefined;
  const ex = t && py ? partnerBreakdown(t, 'X', py) : null; const im = t && py ? partnerBreakdown(t, 'M', py) : null;
  const known = useMemo(() => new Set(shapes.data?.features.map((f) => f.properties.iso3) ?? []), [shapes.data]);
  const routes: Route[] = useMemo(() => [
    ...(ex?.rows.filter((r) => known.has(r.iso3) && r.iso3 !== iso).slice(0, TOP).map((r) => ({ from: iso, to: r.iso3, share: r.share, kind: 'export' as const })) ?? []),
    ...(im?.rows.filter((r) => known.has(r.iso3) && r.iso3 !== iso).slice(0, TOP).map((r) => ({ from: r.iso3, to: iso, share: r.share, kind: 'import' as const })) ?? []),
  ], [ex, im, known, iso]);
  return { shapes, countries, trade, s, c, name, t, py, ex, im, known, routes };
}
type GD = ReturnType<typeof useGlobeData>;

/** Globe on its own; pair with <GlobeFacts> wherever the facts should sit. */
export function GlobeView({ iso, onIso, d }: { iso: string; onIso: (iso: string) => void; d: GD }) {
  if (d.shapes.error || d.countries.error) return <Loading error={d.shapes.error ?? d.countries.error} what="the globe" />;
  if (!d.shapes.data || !d.countries.data) return <div className="skeleton aspect-square w-full rounded-full opacity-60" role="status" aria-label="Loading the globe" />;
  return <Globe shapes={d.shapes.data} selected={iso} onSelect={onIso} routes={d.routes} label={`Interactive globe. ${d.name(iso)} is selected. Arcs show its largest goods-trade partners${d.py ? ` in ${d.py}` : ''}; the same facts are listed beside the globe.`} />;
}

export function GlobeFacts({ iso, onIso, d, wide = false }: { iso: string; onIso: (iso: string) => void; d: GD; wide?: boolean }) {
  const { s, c, name, t, py, ex, im, known, trade } = d;
  const g = latest(s.data?.growth[iso]), f = latest(s.data?.inflation[iso]), dp = latest(s.data?.gdp[iso]);
  return (
    <div className={wide ? 'grid gap-6 md:grid-cols-[minmax(0,15rem)_1fr]' : ''}>
      {(
        <div className={`glass rounded-xl p-4 ${wide ? 'md:col-span-2 grid gap-6 md:grid-cols-[minmax(0,17rem)_1fr]' : ''}`} aria-live="polite"><div>
          <p className="eyebrow">Selected country</p>
          <h3 className="display text-2xl leading-tight">{c?.name ?? iso}</h3>
          <p className="text-sm text-muted">{c?.region}{c?.income ? ` · ${c.income}` : ''}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            {[['GDP', dp, 'gdp'], ['Growth', g, 'growth'], ['Inflation', f, 'inflation']].map(([l, v, id]) => { const def = indicatorById(id as string)!; const x = v as { value: number; year: number } | null; return <div key={l as string}><dt className="text-muted">{l as string}</dt><dd className="num font-semibold">{x ? fmtNumber(x.value, def.kind, def.decimals) : 'n/a'}</dd><dd className="text-xs text-muted">{x ? x.year : 'no data'}</dd></div>; })}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2"><Link className="btn" to={`/country/${iso}`}>Open profile</Link><Link className="btn-quiet" to={`/trade?c=${iso}`}>Trade explorer</Link></div></div>
          {!t && !trade.error ? <Loading what="trade partners" /> : !ex || !py ? <p className="text-sm text-muted">No partner-level trade data for this country, so no routes are drawn.</p> : (
            <div className={`space-y-3 text-sm ${wide ? 'grid items-start gap-6 space-y-0 md:grid-cols-2' : 'mt-4'}`}>
              {([['Sells most to', ex, 'bg-cobalt'], ['Buys most from', im, 'bg-amber']] as const).map(([title, b, dot]) => b && (
                <div key={title}><p className="mb-1 flex items-center gap-2 font-medium"><i className={`inline-block h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />{title} ({py})</p>
                  <ol className="space-y-0.5">{b.rows.filter((r) => known.has(r.iso3) && r.iso3 !== iso).slice(0, TOP).map((r) => <li key={r.iso3} className="flex justify-between gap-3"><button type="button" className="text-left text-cobalt-deep hover:underline" onClick={() => onIso(r.iso3)}>{name(r.iso3)}</button><span className="num text-muted">{(r.share * 100).toFixed(1)}% · {formatUsdThousand(r.value)}</span></li>)}</ol></div>
              ))}
              <p className={`text-xs leading-5 text-muted ${wide ? 'md:col-span-2' : ''}`}>Goods only, current US$, from World Bank WITS (UN Comtrade). Arcs join country centres, not ports, and show who trades with whom, not the route goods travel. Drag the globe to rotate; click a country to select it.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Globe with its facts beside it. */
export function GlobeExplorer({ iso, onIso }: { iso: string; onIso: (iso: string) => void }) {
  const d = useGlobeData(iso);
  return <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]"><GlobeView iso={iso} onIso={onIso} d={d} /><GlobeFacts iso={iso} onIso={onIso} d={d} /></div>;
}
