import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, GeoJSONSource, StyleSpecification } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MapLayer } from "../lib/shared/types";

maplibregl.setWorkerUrl(workerUrl);

export const GIBS_BASE = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";
const LABELS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Reference_Labels_15m/default/default/GoogleMapsCompatible_Level13/{z}/{y}/{x}.png";

export interface Choropleth { values: Record<string, number>; stops: [number, string][]; label: string; opacity?: number }
export interface ActiveLayer { layer: MapLayer; time?: string; opacity?: number }

interface Props {
  active?: ActiveLayer[];
  choropleth?: Choropleth | null;
  selectedIso?: string | null;
  onCountryClick?: (iso: string, name: string, lngLat: { lng: number; lat: number }) => void;
  onMapClick?: (lngLat: { lng: number; lat: number }, iso?: string) => void;
  fitBounds?: [number, number, number, number] | null;
  globe?: boolean;
  autoRotate?: boolean;
  interactive?: boolean;
  showLabels?: boolean;
  baseDim?: number;
  className?: string;
  ariaLabel: string;
  onMove?: (v: { center: [number, number]; zoom: number }) => void;
  view?: { center: [number, number]; zoom: number } | null;
  points?: FeatureCollection | null;
  attribution?: boolean;
}

export function tileUrl(l: MapLayer, time?: string): string {
  const t = time ?? (l.time?.default ? (l.time.step?.includes("D") ? l.time.default.slice(0, 10) : l.time.default) : "default");
  return (l.tiles ?? "").replace("{time}", t);
}

function baseStyle(dim: number, labels: boolean): StyleSpecification {
  return {
    version: 8,
    sources: {
      base: { type: "raster", tiles: [GIBS_BASE], tileSize: 256, maxzoom: 8, attribution: "Base: NASA Blue Marble (GIBS)" },
      countries: { type: "geojson", data: "/data/geo/countries.geojson", attribution: "Boundaries: Natural Earth" },
      ...(labels ? { labels: { type: "raster", tiles: [LABELS], tileSize: 256, maxzoom: 13 } } : {}),
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#05090a" } },
      { id: "base", type: "raster", source: "base", paint: { "raster-opacity": 1 - dim, "raster-saturation": -0.35, "raster-brightness-max": 0.75 } },
      { id: "choropleth", type: "fill", source: "countries", paint: { "fill-color": "#000", "fill-opacity": 0 } },
      { id: "country-hover", type: "fill", source: "countries", paint: { "fill-color": "#b5df63", "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.12, 0] } },
      { id: "country-line", type: "line", source: "countries", paint: { "line-color": "#c9ddd2", "line-opacity": 0.28, "line-width": 0.6 } },
      { id: "country-selected", type: "line", source: "countries", paint: { "line-color": "#b5df63", "line-width": 2 }, filter: ["==", ["get", "iso3"], "__none__"] },
      ...(labels ? [{ id: "labels", type: "raster" as const, source: "labels", paint: { "raster-opacity": 0.85 } }] : []),
    ],
  };
}

export default function MapView({ active = [], choropleth, selectedIso, onCountryClick, onMapClick, fitBounds, globe = false, autoRotate = false,
  interactive = true, showLabels = false, baseDim = 0.35, className = "", ariaLabel, onMove, view, points, attribution = true }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const handlers = useRef({ onCountryClick, onMapClick, onMove });
  handlers.current = { onCountryClick, onMapClick, onMove };
  const syncing = useRef(false);

  useEffect(() => {
    if (!el.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({
        container: el.current, style: baseStyle(baseDim, showLabels), center: view?.center ?? [20, 15], zoom: view?.zoom ?? (globe ? 1.4 : 1.3),
        minZoom: 0.6, maxZoom: 9, interactive, attributionControl: attribution ? { compact: true } : false, renderWorldCopies: !globe, cooperativeGestures: false,
      });
    } catch {
      setFailed("Interactive maps need WebGL, which is not available in this browser.");
      return;
    }
    map.current = m;
    if (interactive) m.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
    m.on("style.load", () => { if (globe) m.setProjection({ type: "globe" }); setReady(true); });
    m.on("error", e => console.warn("map error", e.error?.message));
    let hoverId: number | string | undefined;
    m.on("mousemove", "choropleth", e => {
      const f = e.features?.[0];
      if (!f) return;
      if (hoverId !== undefined) m.setFeatureState({ source: "countries", id: hoverId }, { hover: false });
      hoverId = f.id; if (hoverId !== undefined) m.setFeatureState({ source: "countries", id: hoverId }, { hover: true });
      m.getCanvas().style.cursor = "pointer";
    });
    m.on("mouseleave", "choropleth", () => {
      if (hoverId !== undefined) m.setFeatureState({ source: "countries", id: hoverId }, { hover: false });
      hoverId = undefined; m.getCanvas().style.cursor = "";
    });
    m.on("click", e => {
      const f = m.queryRenderedFeatures(e.point, { layers: ["choropleth"] })[0];
      if (f && handlers.current.onCountryClick) handlers.current.onCountryClick(String(f.properties.iso3), String(f.properties.name), e.lngLat);
      handlers.current.onMapClick?.(e.lngLat, f ? String(f.properties.iso3) : undefined);
    });
    m.on("moveend", () => { if (!syncing.current) handlers.current.onMove?.({ center: [m.getCenter().lng, m.getCenter().lat], zoom: m.getZoom() }); });
    return () => { m.remove(); map.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-rotate (hero globe). Stops on user interaction; respects reduced motion.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !autoRotate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, stopped = false;
    const stop = () => { stopped = true; };
    m.on("mousedown", stop); m.on("touchstart", stop); m.on("wheel", stop);
    const spin = () => {
      if (stopped || !map.current) return;
      const c = m.getCenter(); m.setCenter([c.lng + 0.05, c.lat]);
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => { cancelAnimationFrame(raf); m.off("mousedown", stop); m.off("touchstart", stop); m.off("wheel", stop); };
  }, [ready, autoRotate]);

  // Raster overlays
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const wanted = new Set(active.map(a => `ov-${a.layer.id}`));
    for (const l of m.getStyle().layers ?? []) {
      if (l.id.startsWith("ov-") && !wanted.has(l.id)) { m.removeLayer(l.id); if (m.getSource(l.id)) m.removeSource(l.id); }
    }
    active.forEach(a => {
      const id = `ov-${a.layer.id}`;
      const url = tileUrl(a.layer, a.time);
      const src = m.getSource(id) as maplibregl.RasterTileSource | undefined;
      if (src) {
        if ((src as unknown as { tiles?: string[] }).tiles?.[0] !== url) src.setTiles([url]);
        m.setPaintProperty(id, "raster-opacity", a.opacity ?? 0.85);
      } else {
        m.addSource(id, { type: "raster", tiles: [url], tileSize: 256, maxzoom: a.layer.maxzoom ?? 8,
          attribution: `${a.layer.provider}` });
        m.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": a.opacity ?? 0.85, "raster-fade-duration": 200 } }, "country-line");
      }
    });
  }, [active, ready]);

  // Choropleth
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (!choropleth) { m.setPaintProperty("choropleth", "fill-opacity", 0); return; }
    const match: unknown[] = ["match", ["get", "iso3"]];
    const entries = Object.entries(choropleth.values).filter(([, v]) => Number.isFinite(v));
    for (const [iso, v] of entries) match.push(iso, v);
    match.push(-1e12);
    const valueExpr = entries.length ? match : -1e12;
    const interp: unknown[] = ["interpolate", ["linear"], valueExpr, ...choropleth.stops.flat()];
    const color = ["case", ["==", valueExpr, -1e12], "#000000", interp] as unknown as ExpressionSpecification;
    const opacity = ["case", ["==", valueExpr, -1e12], 0, choropleth.opacity ?? 0.78] as unknown as ExpressionSpecification;
    m.setPaintProperty("choropleth", "fill-color", color);
    m.setPaintProperty("choropleth", "fill-opacity", opacity);
  }, [choropleth, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    m.setFilter("country-selected", ["==", ["get", "iso3"], selectedIso ?? "__none__"]);
  }, [selectedIso, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !fitBounds) return;
    m.fitBounds([[fitBounds[0], fitBounds[1]], [fitBounds[2], fitBounds[3]]], { padding: 40, maxZoom: 5.5, duration: 900 });
  }, [fitBounds, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !view) return;
    const c = m.getCenter();
    if (Math.abs(c.lng - view.center[0]) < 1e-6 && Math.abs(c.lat - view.center[1]) < 1e-6 && Math.abs(m.getZoom() - view.zoom) < 1e-6) return;
    syncing.current = true;
    m.jumpTo({ center: view.center, zoom: view.zoom });
    syncing.current = false;
  }, [view, ready]);

  // Point features (e.g. FIRMS detections)
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const src = m.getSource("points") as GeoJSONSource | undefined;
    const data = points ?? { type: "FeatureCollection", features: [] };
    if (src) src.setData(data);
    else {
      m.addSource("points", { type: "geojson", data });
      m.addLayer({ id: "points", type: "circle", source: "points", paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2, 6, 5], "circle-color": "#ff5a3c", "circle-opacity": 0.85,
        "circle-stroke-color": "#ffd29a", "circle-stroke-width": 0.5 } });
    }
  }, [points, ready]);

  // keep countries source reference warm (used by tests to confirm GeoJSON loaded)
  useEffect(() => { if (ready) void (map.current?.getSource("countries") as GeoJSONSource | undefined); }, [ready]);

  if (failed) return <div className={`flex items-center justify-center bg-charcoal p-6 text-center text-sm text-mute ${className}`}>{failed}</div>;
  return <div ref={el} className={`relative ${className}`} role="region" aria-label={ariaLabel} data-map-ready={ready ? "true" : "false"} />;
}
