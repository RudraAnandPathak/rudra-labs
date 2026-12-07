"use client";
import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import iso from "@/lib/iso-countries.json";

const ISO = iso as Record<string, { iso3: string; name: string }>;
const W = 960;
const H = 500;

// Sequential ramp from deep navy-blue to electric cyan (perceptually ordered, colour-blind safe as a single-hue ramp).
const RAMP = ["#14264a", "#173a66", "#145285", "#0f6ca3", "#0a87bf", "#04a3d9", "#00bfee", "#00d5ff", "#8be9ff"];

export function rampColor(t: number) {
  const i = Math.max(0, Math.min(RAMP.length - 1, Math.floor(t * RAMP.length)));
  return RAMP[i];
}

export interface MapDatum { value: number; label?: string }

export function WorldMap({
  values,
  selected,
  onSelect,
  format,
  ariaLabel,
}: {
  values: Map<string, MapDatum>;
  selected: Set<string>;
  onSelect: (iso3: string, name: string) => void;
  format: (v: number) => string;
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<{ iso3: string; name: string; x: number; y: number } | null>(null);
  const { features, path } = useMemo(() => {
    const topo = world as unknown as Topology;
    const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
    const feats = fc.features.filter((f) => f.properties?.name !== "Antarctica");
    const projection = geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features: feats } as FeatureCollection);
    return { features: feats, path: geoPath(projection) };
  }, []);
  const [min, max] = useMemo(() => {
    const v = [...values.values()].map((d) => d.value).sort((a, b) => a - b);
    if (!v.length) return [0, 1];
    // Use 2nd–98th percentile so a single outlier does not flatten the scale.
    return [v[Math.floor(v.length * 0.02)], v[Math.min(v.length - 1, Math.floor(v.length * 0.98))]];
  }, [values]);
  const norm = (x: number) => (max === min ? 0.5 : (Math.min(max, Math.max(min, x)) - min) / (max - min));

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
        <rect width={W} height={H} fill="transparent" />
        {features.map((f: Feature<Geometry, { name: string }>, i) => {
          const id = String(f.id ?? "").padStart(3, "0");
          const meta = ISO[id];
          const d = meta ? values.get(meta.iso3) : undefined;
          const isSel = meta ? selected.has(meta.iso3) : false;
          return (
            <path
              key={id + i}
              d={path(f) ?? ""}
              fill={d ? rampColor(norm(d.value)) : "#1a2440"}
              stroke={isSel ? "#F4F7FC" : "#080D1B"}
              strokeWidth={isSel ? 1.6 : 0.5}
              className={meta ? "cursor-pointer transition-opacity hover:opacity-80" : ""}
              onMouseMove={(e) => {
                if (!meta) return;
                const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setHover({ iso3: meta.iso3, name: meta.name ?? f.properties.name, x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onMouseLeave={() => setHover(null)}
              onClick={() => meta && onSelect(meta.iso3, meta.name ?? f.properties.name)}
            >
              <title>{`${meta?.name ?? f.properties.name}: ${d ? format(d.value) : "no data"}`}</title>
            </path>
          );
        })}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute glass rounded-lg px-3 py-2 text-xs" style={{ left: Math.min(hover.x + 12, 760), top: hover.y + 12 }}>
          <p className="text-white">{hover.name}</p>
          <p className="text-soft/80 tabular-nums">{values.get(hover.iso3) ? `${format(values.get(hover.iso3)!.value)}${values.get(hover.iso3)!.label ? ` (${values.get(hover.iso3)!.label})` : ""}` : "No data"}</p>
        </div>
      )}
      <div className="flex items-center gap-2 mt-2 text-[11px] text-muted">
        <span className="tabular-nums">{format(min)}</span>
        <div className="flex h-2 flex-1 max-w-64 rounded overflow-hidden">
          {RAMP.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
        </div>
        <span className="tabular-nums">{format(max)}</span>
        <span className="inline-flex items-center gap-1 ml-3"><span className="h-2 w-3 rounded-sm bg-[#1a2440]" /> No data</span>
      </div>
    </div>
  );
}

export function countryName(iso3: string): string {
  for (const v of Object.values(ISO)) if (v.iso3 === iso3) return v.name;
  return iso3;
}
