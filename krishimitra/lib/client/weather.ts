"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getJson, ApiError } from "./api";
import { useStore } from "./store";
import type { Forecast, WeatherAlert } from "../weather";

export interface WeatherData { forecast: Forecast; summary: { days: number; rainMm: number; meanEt0: number | null; et0Days: number }; alerts: WeatherAlert[]; note: { en: string; hi: string }; alertNote: string }
export type WeatherStatus = "idle" | "loading" | "ok" | "error";

export function describeForSnapshot(d: WeatherData): string {
  const days = d.forecast.days;
  const mx = days.map((x) => x.tMax).filter((x): x is number => x !== null);
  const mn = days.map((x) => x.tMin).filter((x): x is number => x !== null);
  const range = (a: number[]) => (a.length ? `${Math.min(...a)} to ${Math.max(...a)}` : "unknown");
  const alerts = d.alerts.length ? d.alerts.map((a) => `${a.title.en} on ${a.dates.join(", ")}`).join("; ") : "none";
  return `Forecast for the next ${days.length} days: total rain ${d.summary.rainMm} mm; maximum temperature ${range(mx)} °C; minimum temperature ${range(mn)} °C; mean reference evapotranspiration ${d.summary.meanEt0 ?? "unknown"} mm/day; alerts: ${alerts}.`;
}

/** Loads the forecast for a point and stores a short snapshot so other pages and the assistant can use the same real data. */
export function useWeather(lat: number | null, lon: number | null, place?: string) {
  const { dispatch } = useStore();
  const [status, setStatus] = useState<WeatherStatus>("idle");
  const [data, setData] = useState<WeatherData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (lat === null || lon === null) return;
    const id = ++seq.current;
    setStatus("loading"); setError(null);
    try {
      const q = new URLSearchParams({ lat: String(lat), lon: String(lon), days: "7" });
      if (place) q.set("place", place);
      const d = (await getJson<WeatherData & { ok: true }>(`/api/weather?${q}`)) as WeatherData;
      if (id !== seq.current) return;
      setData(d); setStatus("ok");
      dispatch({ type: "weather", weather: { place, fetchedAt: d.forecast.fetchedAt, source: d.forecast.source, summary: describeForSnapshot(d), meanEt0: d.summary.meanEt0, rainMm: d.summary.rainMm, days: d.forecast.days.length } });
    } catch (e) {
      if (id !== seq.current) return;
      setError(e instanceof ApiError ? e.message : "The weather could not be loaded."); setStatus("error"); setData(null);
    }
  }, [lat, lon, place, dispatch]);
  useEffect(() => { void load(); }, [load]);
  return { status, data, error, reload: load };
}
