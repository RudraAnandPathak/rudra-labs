import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, GeoJSONSource, StyleSpecification } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

maplibregl.setWorkerUrl(workerUrl);


export type Overlay =
  | { id: string; type: "circle"; data: FeatureCollection | string; color: string | ExpressionSpecification; radius?: number | ExpressionSpecification;
      opacity?: number; cluster?: boolean; minzoom?: number; stroke?: string; filter?: ExpressionSpecification; interactive?: boolean }
  | { id: string; type: "line"; data: FeatureCollection | string; color: string | ExpressionSpecification; width?: number | ExpressionSpecification; opacity?: number; minzoom?: number; dash?: number[]; interactive?: boolean }
  | { id: string; type: "raster"; tiles: string; opacity?: number; maxzoom?: number; attribution?: string };

export interface Choropleth { values: Record<string, number>; stops: [number, string][]; opacity?: number }
export interface FeatureHit { layer: string; properties: Record<string, unknown>; lngLat: { lng: number; lat: number }; clusterCount?: number }

interface Props {
  overlays?: Overlay[];
  choropleth?: Choropleth | null;
  selectedIso?: string | null;
  fitBounds?: [number, number, number, number] | null;
  flyTo?: { center: [number, number]; zoom: number } | null;
  globe?: boolean;
  interactive?: boolean;
  autoRotate?: boolean;
  attribution?: boolean;
  initial?: { center: [number, number]; zoom: number };
  className?: string;
  ariaLabel: string;
  onFeatureClick?: (hit: FeatureHit) => void;
  onCountryClick?: (iso3: string, name: string) => void;
  onHover?: (hit: FeatureHit | null) => void;
  popup?: (hit: FeatureHit) => HTMLElement | null;
}

function baseStyle(): StyleSpecification {
  return {
    version: 8,
    sources: { countries: { type: "geojson", data: "/data/geo/countries.geojson", promoteId: "iso3", attribution: "Boundaries © Natural Earth" } },
    layers: [
      { id: "ocean", type: "background", paint: { "background-color": "#050912" } },
      { id: "land", type: "fill", source: "countries", paint: { "fill-color": "#0f1622" } },
      { id: "choropleth", type: "fill", source: "countries", paint: { "fill-color": "#000", "fill-opacity": 0 } },
      { id: "hover", type: "fill", source: "countries", paint: { "fill-color": "#3d8bff", "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.12, 0] } },
      { id: "borders", type: "line", source: "countries", paint: { "line-color": "#2b3b52", "line-width": 0.6 } },
      { id: "selected", type: "line", source: "countries", paint: { "line-color": "#ffb020", "line-width": 1.8 }, filter: ["==", ["get", "iso3"], "__none__"] },
    ],
  };
}

export { NIGHT_LIGHTS, popupEl } from "./mapUtils";

export default function MapView({ overlays = [], choropleth, selectedIso, fitBounds, flyTo, globe = false, interactive = true, autoRotate = false, attribution = true,
  initial, className = "", ariaLabel, onFeatureClick, onCountryClick, onHover, popup }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const cb = useRef({ onFeatureClick, onCountryClick, onHover, popup });
  cb.current = { onFeatureClick, onCountryClick, onHover, popup };
  const interactiveLayers = useRef<string[]>([]);

  useEffect(() => {
    if (!el.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: el.current, style: baseStyle(), center: initial?.center ?? [15, 20], zoom: initial?.zoom ?? 1.3, minZoom: 0.5, maxZoom: 12,
        interactive, attributionControl: attribution ? { compact: true } : false, renderWorldCopies: !globe });
    } catch { setFailed("Interactive maps need WebGL, which is not available in this browser."); return; }
    map.current = m;
    if (interactive) m.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
    m.on("style.load", () => { if (globe) m.setProjection({ type: "globe" }); setReady(true); });
    m.on("error", e => console.warn("map:", e.error?.message));
    let hoverId: string | number | undefined;
    m.on("mousemove", e => {
      const f = m.queryRenderedFeatures(e.point, { layers: ["choropleth"] })[0];
      if (hoverId !== undefined) m.setFeatureState({ source: "countries", id: hoverId }, { hover: false });
      hoverId = f?.id; if (hoverId !== undefined) m.setFeatureState({ source: "countries", id: hoverId }, { hover: true });
      const hits = interactiveLayers.current.length ? m.queryRenderedFeatures(e.point, { layers: interactiveLayers.current.filter(l => m.getLayer(l)) }) : [];
      m.getCanvas().style.cursor = hits.length ? "pointer" : "";
      if (cb.current.onHover) cb.current.onHover(hits[0] ? { layer: hits[0].layer.id, properties: hits[0].properties, lngLat: e.lngLat } : null);
    });
    m.on("click", async e => {
      const hits = interactiveLayers.current.length ? m.queryRenderedFeatures(e.point, { layers: interactiveLayers.current.filter(l => m.getLayer(l)) }) : [];
      const h = hits[0];
      if (h) {
        const props = h.properties as Record<string, unknown>;
        if (props.cluster) {
          const src = m.getSource(h.source) as GeoJSONSource;
          const z = await src.getClusterExpansionZoom(props.cluster_id as number);
          m.easeTo({ center: (h.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z });
          return;
        }
        const hit: FeatureHit = { layer: h.layer.id.replace(/-(pts|line)$/, ""), properties: props, lngLat: e.lngLat };
        cb.current.onFeatureClick?.(hit);
        const content = cb.current.popup?.(hit);
        popupRef.current?.remove();
        if (content) popupRef.current = new maplibregl.Popup({ closeButton: true, maxWidth: "300px" }).setLngLat(e.lngLat).setDOMContent(content).addTo(m);
        return;
      }
      const c = m.queryRenderedFeatures(e.point, { layers: ["choropleth"] })[0];
      if (c) cb.current.onCountryClick?.(String(c.properties.iso3), String(c.properties.name));
    });
    return () => { m.remove(); map.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // overlays
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const want = new Set(overlays.map(o => o.id));
    for (const l of [...(m.getStyle().layers ?? [])]) {
      const base = l.id.replace(/-(pts|line|clusters|raster)$/, "");
      if (l.id.startsWith("ov:") && !want.has(base.slice(3))) m.removeLayer(l.id);
    }
    for (const id of Object.keys(m.getStyle().sources)) if (id.startsWith("ov:") && !want.has(id.slice(3))) m.removeSource(id);
    const inter: string[] = [];
    for (const o of overlays) {
      const sid = `ov:${o.id}`;
      if (o.type === "raster") {
        if (!m.getSource(sid)) {
          m.addSource(sid, { type: "raster", tiles: [o.tiles], tileSize: 256, maxzoom: o.maxzoom ?? 8, attribution: o.attribution });
          m.addLayer({ id: `${sid}-raster`, type: "raster", source: sid, paint: { "raster-opacity": o.opacity ?? 0.8 } }, "choropleth");
        } else m.setPaintProperty(`${sid}-raster`, "raster-opacity", o.opacity ?? 0.8);
        continue;
      }
      const src = m.getSource(sid) as GeoJSONSource | undefined;
      if (!src) {
        m.addSource(sid, o.type === "circle" && o.cluster ? { type: "geojson", data: o.data, cluster: true, clusterRadius: 42, clusterMaxZoom: 6 } : { type: "geojson", data: o.data });
      } else if (typeof o.data !== "string") src.setData(o.data);
      if (o.type === "circle") {
        if (o.cluster && !m.getLayer(`${sid}-clusters`)) {
          m.addLayer({ id: `${sid}-clusters`, type: "circle", source: sid, filter: ["has", "point_count"], paint: {
            "circle-color": typeof o.color === "string" ? o.color : "#3d8bff", "circle-opacity": 0.28, "circle-stroke-width": 1.2,
            "circle-stroke-color": typeof o.color === "string" ? o.color : "#3d8bff",
            "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 8, 50, 16, 500, 26] } });
        }
        if (!m.getLayer(`${sid}-pts`)) {
          m.addLayer({ id: `${sid}-pts`, type: "circle", source: sid, minzoom: o.minzoom ?? 0,
            filter: o.cluster ? ["!", ["has", "point_count"]] : (o.filter ?? ["all"]),
            paint: { "circle-color": o.color, "circle-radius": o.radius ?? 3, "circle-opacity": o.opacity ?? 0.85, "circle-stroke-color": o.stroke ?? "#04070d", "circle-stroke-width": 0.5 } });
        } else {
          m.setPaintProperty(`${sid}-pts`, "circle-color", o.color);
          m.setPaintProperty(`${sid}-pts`, "circle-radius", o.radius ?? 3);
          if (!o.cluster) m.setFilter(`${sid}-pts`, o.filter ?? ["all"]);
        }
        if (o.interactive !== false) { inter.push(`${sid}-pts`); if (o.cluster) inter.push(`${sid}-clusters`); }
      } else {
        if (!m.getLayer(`${sid}-line`)) {
          m.addLayer({ id: `${sid}-line`, type: "line", source: sid, minzoom: o.minzoom ?? 0, layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": o.color, "line-width": o.width ?? 1, "line-opacity": o.opacity ?? 0.8, ...(o.dash ? { "line-dasharray": o.dash } : {}) } }, "selected");
        } else { m.setPaintProperty(`${sid}-line`, "line-color", o.color); m.setPaintProperty(`${sid}-line`, "line-opacity", o.opacity ?? 0.8); }
        if (o.interactive) inter.push(`${sid}-line`);
      }
    }
    interactiveLayers.current = inter;
  }, [overlays, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (!choropleth || !Object.keys(choropleth.values).length) { m.setPaintProperty("choropleth", "fill-opacity", 0); return; }
    const match: unknown[] = ["match", ["get", "iso3"]];
    for (const [iso, v] of Object.entries(choropleth.values)) if (Number.isFinite(v)) match.push(iso, v);
    match.push(-1e12);
    const color = ["case", ["==", match, -1e12], "#000000", ["interpolate", ["linear"], match, ...choropleth.stops.flat()]] as unknown as ExpressionSpecification;
    m.setPaintProperty("choropleth", "fill-color", color);
    m.setPaintProperty("choropleth", "fill-opacity", ["case", ["==", match, -1e12], 0, choropleth.opacity ?? 0.85] as unknown as ExpressionSpecification);
  }, [choropleth, ready]);

  useEffect(() => { const m = map.current; if (m && ready) m.setFilter("selected", ["==", ["get", "iso3"], selectedIso ?? "__none__"]); }, [selectedIso, ready]);
  useEffect(() => { const m = map.current; if (m && ready && fitBounds) m.fitBounds([[fitBounds[0], fitBounds[1]], [fitBounds[2], fitBounds[3]]], { padding: 40, maxZoom: 6, duration: 800 }); }, [fitBounds, ready]);
  useEffect(() => { const m = map.current; if (m && ready && flyTo) m.flyTo({ center: flyTo.center, zoom: flyTo.zoom, duration: 900 }); }, [flyTo, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !autoRotate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, stop = false;
    const halt = () => { stop = true; };
    m.on("mousedown", halt); m.on("touchstart", halt); m.on("wheel", halt);
    const spin = () => { if (stop || !map.current) return; const c = m.getCenter(); m.setCenter([c.lng + 0.04, c.lat]); raf = requestAnimationFrame(spin); };
    raf = requestAnimationFrame(spin);
    return () => { cancelAnimationFrame(raf); m.off("mousedown", halt); m.off("touchstart", halt); m.off("wheel", halt); };
  }, [ready, autoRotate]);

  if (failed) return <div className={`flex items-center justify-center bg-graphite p-6 text-center text-sm text-fog ${className}`}>{failed}</div>;
  // maplibre forces position:relative on its container, so the container fills a separately positioned wrapper.
  return (
    <div className={className} role="region" aria-label={ariaLabel} data-map-ready={ready ? "true" : "false"}>
      <div ref={el} className="h-full w-full" />
    </div>
  );
}
