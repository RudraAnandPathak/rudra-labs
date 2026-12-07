import type { DataKind, SourceStatus } from "./shared/types";

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(1) + " bn";
  if (a >= 1e6) return (v / 1e6).toFixed(2) + " M";
  if (a >= 1e4) return Math.round(v).toLocaleString("en-US");
  if (a >= 100) return v.toFixed(Math.min(digits, 1));
  return v.toFixed(digits);
}

export function fmtSigned(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return (v > 0 ? "+" : v < 0 ? "−" : "±") + fmtNum(Math.abs(v), digits);
}

export function fmtP(p: number): string {
  if (!Number.isFinite(p)) return "—";
  return p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`;
}

export function fmtTime(t: string | number): string {
  if (typeof t === "number") return String(t);
  if (/^\d{4}-\d{2}$/.test(t)) {
    const [y, m] = t.split("-");
    return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return new Date(t + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return t;
}

export const KIND_META: Record<DataKind, { label: string; color: string; hint: string }> = {
  observed: { label: "Observed", color: "#5fd0d6", hint: "Direct measurements from instruments (stations, buoys, flask samples)." },
  satellite_estimate: { label: "Satellite estimate", color: "#b5df63", hint: "Derived from satellite sensors via retrieval algorithms – an estimate, not a direct in-situ measurement." },
  reanalysis: { label: "Reanalysis", color: "#7fc8a9", hint: "Observations assimilated into a weather model to produce complete gridded fields." },
  modelled: { label: "Modelled", color: "#e6b450", hint: "Output of a numerical model, possibly constrained by observations." },
  projection: { label: "Projection", color: "#b2a2e8", hint: "Possible future under a stated scenario. Not a forecast or a guarantee." },
  compiled: { label: "Compiled statistics", color: "#c9b79c", hint: "Statistics compiled from national reporting or inventories." },
};

export const STATUS_META: Record<SourceStatus, { label: string; color: string }> = {
  operational: { label: "Operational", color: "#b5df63" },
  partially_operational: { label: "Partially operational", color: "#e6b450" },
  awaiting_credentials: { label: "Awaiting credentials", color: "#b2a2e8" },
  unavailable: { label: "Unavailable", color: "#ef7a5f" },
  historical_snapshot: { label: "Historical snapshot", color: "#82958b" },
};

/** Sequential colour ramps (dark-background friendly). */
export const RAMPS = {
  heat: ["#1b3a4b", "#2f6f73", "#7fbf7b", "#e6d36b", "#f29a4a", "#e2553f", "#a3203a"],
  diverging: ["#2c6fb7", "#6aa5d6", "#b8d7e8", "#efefe6", "#f2c38e", "#e57d4c", "#b9302c"],
  green: ["#2a1d12", "#6b4f2a", "#a48a43", "#8fb24a", "#4f9a4f", "#1f7a4a", "#0d5537"],
  loss: ["#13221f", "#3e3a24", "#7a5a22", "#b8741f", "#e08a2c", "#f0b35c", "#fde3a7"],
  water: ["#0d2b3a", "#16506b", "#1f7a99", "#3fa7c0", "#e6c96b", "#e88a4a", "#c9423a"],
  air: ["#173a2d", "#3f7d4e", "#b5c95a", "#e6b450", "#e5803f", "#cf4a3a", "#8e2244"],
  pressure: ["#16352b", "#2f5d3b", "#6c8a3a", "#c2b24a", "#e08a3a", "#d4553a", "#9a2340"],
};
