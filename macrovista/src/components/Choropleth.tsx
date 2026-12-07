import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Country, IndicatorDef } from '../../shared/types';
import { fmtNumber } from '../../shared/stats';

const RAMP = ['#12324f', '#16506d', '#1a7390', '#22979f', '#3dbdbb', '#7adbd0', '#c4f5e8'];
export const NO_DATA = '#1b2644';

/** Equal-count (quantile) bins over the values shown, so the colour scale reflects what is on the map. */
export function quantileBreaks(values: number[], bins = RAMP.length): number[] {
  const v = [...values].sort((a, b) => a - b);
  if (v.length < bins) return [];
  return Array.from({ length: bins - 1 }, (_, i) => v[Math.floor(((i + 1) * v.length) / bins)]);
}
const binOf = (x: number, br: number[]) => { let i = 0; while (i < br.length && x >= br[i]) i++; return i; };

export function Choropleth({ shapes, values, ind, year, countries, onPick }: {
  shapes: GeoJSON.FeatureCollection<GeoJSON.Geometry, { iso3: string; name: string }>;
  values: Record<string, number>; ind: IndicatorDef; year: number; countries: Country[]; onPick: (iso3: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const W = 960, H = 480;
  const paths = useMemo(() => {
    const proj = geoNaturalEarth1().fitSize([W, H], { type: 'FeatureCollection', features: shapes.features.filter((f) => f.properties.iso3 !== 'ATA') } as GeoJSON.FeatureCollection);
    const gp = geoPath(proj);
    return shapes.features.filter((f) => f.properties.iso3 !== 'ATA').map((f) => ({ iso3: f.properties.iso3, name: f.properties.name, d: gp(f) ?? '' }));
  }, [shapes]);
  const br = useMemo(() => quantileBreaks(Object.values(values)), [values]);
  const nameOf = (iso: string, fallback: string) => countries.find((c) => c.iso3 === iso)?.name ?? fallback;
  const hv = hover ? values[hover] : undefined;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`World map of ${ind.label}, ${year}. Use the country search or the table to open a country.`}>
        {paths.map((p) => {
          const v = values[p.iso3];
          return <path key={p.iso3} d={p.d} fill={v === undefined || !br.length ? NO_DATA : RAMP[binOf(v, br)]} stroke={hover === p.iso3 ? '#ffffff' : 'rgba(6,11,24,.7)'} strokeWidth={hover === p.iso3 ? 1.4 : 0.5} className="cursor-pointer"
            onMouseEnter={() => setHover(p.iso3)} onMouseLeave={() => setHover(null)} onClick={() => onPick(p.iso3)} />;
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span aria-live="polite" className="min-h-[1.25rem] text-sm text-ink">
          {hover ? <><b>{nameOf(hover, paths.find((p) => p.iso3 === hover)?.name ?? hover)}</b>: {hv === undefined ? `no ${year} value in the source` : fmtNumber(hv, ind.kind, ind.decimals)} ({year})</> : 'Hover a country, or click to open its profile.'}
        </span>
        <span className="flex items-center gap-1" aria-label="Colour scale, low to high">
          low {RAMP.map((c) => <i key={c} className="inline-block h-3 w-6" style={{ background: c }} />)} high
          <i className="ml-2 inline-block h-3 w-6" style={{ background: NO_DATA }} /> no value for {year}
        </span>
      </figcaption>
    </figure>
  );
}
