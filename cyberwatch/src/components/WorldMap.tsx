import { useEffect, useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { CountryCount } from '../lib/stats';

interface Props { counts: CountryCount[]; label: string; unit: string; selected?: number | null; onSelect?: (iso: number | null) => void }

const W = 960, H = 480;
type Props2 = { name: string };

/** Choropleth by ISO 3166-1 numeric code. Countries with no recorded entry are shown dark, not zero. */
export default function WorldMap({ counts, label, unit, selected, onSelect }: Props) {
  const [geo, setGeo] = useState<FeatureCollection<Geometry, Props2> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hover, setHover] = useState<{ name: string; n: number } | null>(null);
  useEffect(() => {
    let alive = true;
    import('world-atlas/countries-110m.json').then((m) => {
      if (!alive) return;
      const topo = m.default as unknown as Topology<{ countries: GeometryCollection<Props2> }>;
      setGeo(feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, Props2>);
    }).catch(() => alive && setErr('The map outlines could not be loaded.'));
    return () => { alive = false; };
  }, []);
  const by = useMemo(() => new Map(counts.map((c) => [c.iso, c])), [counts]);
  const max = Math.max(1, ...counts.map((c) => c.count));
  const paths = useMemo(() => {
    if (!geo) return [];
    const proj = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' } as never);
    const gp = geoPath(proj);
    return geo.features.map((f) => ({ id: Number((f as unknown as { id: string | number }).id), name: f.properties?.name ?? '', d: gp(f) ?? '' })).filter((p) => p.d);
  }, [geo]);
  if (err) return <p className="text-sm text-rd-soft">{err}</p>;
  if (!geo) return <div className="flex h-64 items-center justify-center text-sm text-ink-mute">Loading map…</div>;
  const shade = (n: number) => {
    const t = Math.sqrt(n / max);
    return `rgba(34,211,238,${(0.22 + 0.7 * t).toFixed(2)})`;
  };
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full rounded-lg bg-ink-900">
        <path d="M0 0" />
        {paths.map((p) => {
          const c = by.get(p.id);
          const sel = selected === p.id;
          return (
            <path key={p.id + p.name} d={p.d} fill={c ? shade(c.count) : '#111a2c'} stroke={sel ? '#fff' : '#26365a'} strokeWidth={sel ? 1.4 : 0.4}
              onMouseEnter={() => setHover({ name: p.name, n: c?.count ?? 0 })} onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(sel ? null : c ? p.id : null)} style={{ cursor: c && onSelect ? 'pointer' : 'default' }}>
              <title>{`${p.name}: ${c ? `${c.count} ${unit}` : 'none recorded'}`}</title>
            </path>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-mute">
        <span aria-live="polite">{hover ? `${hover.name}: ${hover.n ? `${hover.n} ${unit}` : 'none recorded'}` : 'Hover or tap a country. Dark means none recorded in this source, not zero incidents.'}</span>
        <span className="flex items-center gap-1.5" aria-hidden>
          fewer <span className="h-2 w-24 rounded" style={{ background: 'linear-gradient(90deg, rgba(34,211,238,0.22), rgba(34,211,238,0.92))' }} /> more
        </span>
      </figcaption>
    </figure>
  );
}
