import type { Delivery, SourceStatus } from "./shared/types";

export function fmt(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e12) return (v / 1e12).toFixed(2) + " T";
  if (a >= 1e9) return (v / 1e9).toFixed(2) + " bn";
  if (a >= 1e6) return (v / 1e6).toFixed(2) + " M";
  if (a >= 1e4) return Math.round(v).toLocaleString("en-US");
  if (a >= 100) return v.toFixed(Math.min(digits, 1));
  if (a >= 1) return v.toFixed(digits);
  return v.toFixed(Math.max(digits, 2));
}

export function fmtUnit(v: number | null | undefined, unit: string, digits = 1): string {
  if (v === null || v === undefined) return "no data";
  if (unit === "current US$") return "US$ " + fmt(v, digits);
  return `${fmt(v, digits)} ${unit}`;
}

export function fmtSigned(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return (v > 0 ? "+" : v < 0 ? "−" : "±") + fmt(Math.abs(v), digits);
}

export function fmtP(p: number): string { return !Number.isFinite(p) ? "—" : p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`; }

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const CATEGORY_META: Record<string, { label: string; color: string }> = {
  energy: { label: "Energy", color: "#ffb020" },
  transport: { label: "Transport", color: "#3d8bff" },
  water: { label: "Water", color: "#2fc4d6" },
  digital: { label: "Digital", color: "#a48bff" },
  urban: { label: "Urban", color: "#3ccf91" },
  economy: { label: "Economy", color: "#c3ccd9" },
  environment: { label: "Environment", color: "#8bd17c" },
  investment: { label: "Investment", color: "#e58f6a" },
};

export const DELIVERY_META: Record<Delivery, { label: string; color: string; hint: string }> = {
  snapshot: { label: "Downloaded snapshot", color: "#6aa9ff", hint: "Downloaded and validated by the AegisGrid pipeline on the collection date." },
  cached_api: { label: "Cached API", color: "#3ccf91", hint: "Fetched from the provider's API on request and cached at the edge." },
  live: { label: "Live", color: "#ffb020", hint: "Requested live at the time you use the feature." },
  derived: { label: "Derived indicator", color: "#a48bff", hint: "Calculated by AegisGrid from source data." },
  experimental: { label: "Experimental", color: "#ff6b5e", hint: "An AegisGrid calculation that is not an official statistic." },
};

export const STATUS_META: Record<SourceStatus, { label: string; color: string }> = {
  operational: { label: "Operational", color: "#3ccf91" },
  partially_operational: { label: "Partial", color: "#f2b84b" },
  awaiting_credentials: { label: "Awaiting credentials", color: "#a48bff" },
  unavailable: { label: "Unavailable", color: "#ff6b5e" },
  historical_snapshot: { label: "Stale snapshot", color: "#8592a6" },
};

export const FUEL_COLORS: Record<string, string> = {
  Coal: "#8c7b6b", Gas: "#e58f6a", Oil: "#b2675e", Nuclear: "#c48bff", Hydro: "#2fc4d6", Wind: "#9fd3ff", Solar: "#ffd24a",
  Biomass: "#7fc56b", Geothermal: "#ff8a3d", Waste: "#9aa3b2", Storage: "#5d7ef0", Cogeneration: "#b0b8c6", Other: "#6f7a8c",
  "Wave and Tidal": "#3a9fd8", Petcoke: "#7b6a5b",
};

export const MIX_COLORS: Record<string, string> = {
  coal: "#8c7b6b", gas: "#e58f6a", oil: "#b2675e", nuclear: "#c48bff", hydro: "#2fc4d6", wind: "#9fd3ff", solar: "#ffd24a", bioenergy: "#7fc56b", other_renewables: "#3ccf91",
};

/** Sequential ramps for choropleths. */
export const RAMPS = {
  volt: ["#0b1730", "#123266", "#1b4f9c", "#2a6fd6", "#4c93ff", "#8bbcff", "#d6e7ff"],
  amber: ["#1a1206", "#3d2a08", "#6b4a0c", "#a87110", "#e09a18", "#ffbe4d", "#ffe3a8"],
  teal: ["#06191c", "#0b3a40", "#0f5c66", "#14808e", "#22a8b8", "#5ccbd8", "#b5eef4"],
  diverge: ["#c0392b", "#e58f6a", "#f2d0a4", "#ece9e2", "#a9c8ef", "#5a96e8", "#1f5fc4"],
};
