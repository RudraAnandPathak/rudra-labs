"use client";
import { useEffect, useRef } from "react";
import type { Map as LMap, CircleMarker } from "leaflet";

/** OpenStreetMap tiles via Leaflet. Click or tap to place the farm. Tiles are fetched from tile.openstreetmap.org (see the privacy page). */
export default function MapPicker({ lat, lon, onPick, height = 280 }: { lat: number | null; lon: number | null; onPick: (lat: number, lon: number) => void; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !el.current || map.current) return;
      const m = L.map(el.current, { scrollWheelZoom: false }).setView([lat ?? 26.85, lon ?? 80.95], lat === null ? 6 : 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
      m.on("click", (e) => pick.current(Number(e.latlng.lat.toFixed(4)), Number(e.latlng.lng.toFixed(4))));
      map.current = m;
      if (lat !== null && lon !== null) marker.current = L.circleMarker([lat, lon], { radius: 9, color: "#123c2d", weight: 3, fillColor: "#83b96b", fillOpacity: 0.9 }).addTo(m);
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; marker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    (async () => {
      const m = map.current;
      if (!m || lat === null || lon === null) return;
      const L = (await import("leaflet")).default;
      if (marker.current) marker.current.setLatLng([lat, lon]);
      else marker.current = L.circleMarker([lat, lon], { radius: 9, color: "#123c2d", weight: 3, fillColor: "#83b96b", fillOpacity: 0.9 }).addTo(m);
      m.setView([lat, lon], Math.max(m.getZoom(), 10));
    })();
  }, [lat, lon]);
  return <div ref={el} style={{ height }} className="w-full overflow-hidden rounded-xl border border-line" role="application" aria-label="Map. Tap to place your farm." />;
}
