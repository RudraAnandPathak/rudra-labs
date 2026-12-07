/** Report Studio model: turns a selection into a structured, sourced report. Pure (tested). */
import type { Indicator } from "./shared/types";
import { fmt } from "./format";

export interface ReportSpec { countries: string[]; indicators: string[]; start: number; end: number; title?: string }
export interface ReportCell { start: [number, number] | null; end: [number, number] | null; change: number | null }
export interface ReportIndicator { id: string; title: string; unit: string; category: string; provider: string; url: string; collected: string; higher_is: string;
  cells: Record<string, ReportCell>; observations: string[]; missing: string[]; limitations: string[] }
export interface Report { title: string; generated: string; spec: ReportSpec; summary: string[]; indicators: ReportIndicator[]; sources: { provider: string; title: string; url: string; collected: string }[]; methodology: string[]; limitations: string[] }

function inRange(s: [number, number][] | undefined, a: number, b: number) { return (s ?? []).filter(([y]) => y >= a && y <= b); }

export function buildReport(spec: ReportSpec, byId: Record<string, Indicator>, name: (iso: string) => string, now = new Date()): Report {
  if (!spec.countries.length) throw new Error("Select at least one country.");
  if (!spec.indicators.length) throw new Error("Select at least one indicator.");
  if (spec.start > spec.end) throw new Error("The start year must not be after the end year.");
  const inds: ReportIndicator[] = [];
  for (const id of spec.indicators) {
    const d = byId[id];
    if (!d) continue;
    const cells: Record<string, ReportCell> = {};
    const missing: string[] = [];
    for (const iso of spec.countries) {
      const s = inRange(d.data[iso] ?? d.groups[iso], spec.start, spec.end);
      if (!s.length) { missing.push(iso); cells[iso] = { start: null, end: null, change: null }; continue; }
      const a = s[0], b = s[s.length - 1];
      cells[iso] = { start: a, end: b, change: s.length > 1 ? b[1] - a[1] : null };
    }
    const have = spec.countries.filter(i => cells[i].end);
    const obs: string[] = [];
    if (have.length > 1) {
      const sorted = [...have].sort((x, y) => cells[y].end![1] - cells[x].end![1]);
      const hi = sorted[0], lo = sorted[sorted.length - 1];
      obs.push(`Highest latest value: ${name(hi)}, ${fmt(cells[hi].end![1])} ${d.unit} (${cells[hi].end![0]}); lowest: ${name(lo)}, ${fmt(cells[lo].end![1])} ${d.unit} (${cells[lo].end![0]}).`);
      const yrs = new Set(have.map(i => cells[i].end![0]));
      if (yrs.size > 1) obs.push(`Latest years differ between countries (${[...yrs].sort().join(", ")}), so values are not from the same year.`);
    } else if (have.length === 1) {
      const c = cells[have[0]];
      obs.push(`${name(have[0])}: ${fmt(c.end![1])} ${d.unit} in ${c.end![0]}.`);
    }
    const withChange = have.filter(i => cells[i].change !== null);
    if (withChange.length) {
      const big = [...withChange].sort((x, y) => Math.abs(cells[y].change!) - Math.abs(cells[x].change!))[0];
      const c = cells[big];
      obs.push(`Largest change in the period: ${name(big)}, ${c.change! >= 0 ? "+" : "−"}${fmt(Math.abs(c.change!))} ${d.unit} between ${c.start![0]} and ${c.end![0]}.`);
    }
    if (missing.length) obs.push(`No data in ${spec.start}–${spec.end} for ${missing.map(name).join(", ")}.`);
    inds.push({ id, title: d.title, unit: d.unit, category: d.category, provider: d.provider, url: d.origin_url, collected: d.collected_at, higher_is: d.higher_is, cells, observations: obs, missing, limitations: d.limitations });
  }
  const totalCells = inds.length * spec.countries.length;
  const filled = inds.reduce((s, i) => s + spec.countries.filter(c => i.cells[c].end).length, 0);
  const summary = [
    `This report covers ${spec.countries.length} ${spec.countries.length === 1 ? "country" : "countries"} (${spec.countries.map(name).join(", ")}) and ${inds.length} indicators for ${spec.start}–${spec.end}.`,
    `${filled} of ${totalCells} country–indicator combinations have at least one value in the period (${totalCells ? Math.round((filled / totalCells) * 100) : 0}% coverage).`,
    "All figures are taken directly from the cited datasets; observations below are computed from those figures and contain no external interpretation.",
  ];
  const sources = [...new Map(inds.map(i => [i.url, { provider: i.provider, title: i.title, url: i.url, collected: i.collected }])).values()];
  return {
    title: spec.title?.trim() || `Infrastructure report: ${spec.countries.map(name).join(", ")}`,
    generated: now.toISOString(), spec, summary, indicators: inds, sources,
    methodology: [
      "Values are the first and last reported observations for each country within the selected period; no gaps are filled or interpolated.",
      "Change is the difference between those two observations, in the indicator's own unit. Years can differ between countries.",
      "Data were collected by the AegisGrid pipeline on the dates listed under Sources and validated for range, duplicates and coverage.",
    ],
    limitations: [
      "Official statistics are revised; values may differ from the provider's current release.",
      "Indicators measure access, use or activity, not the quality, reliability or condition of infrastructure.",
      "Comparisons across countries are affected by differences in survey years and national definitions.",
    ],
  };
}

/** Flatten a report to CSV rows. */
export function reportRows(r: Report, name: (iso: string) => string): (string | number | null)[][] {
  const rows: (string | number | null)[][] = [["indicator", "unit", "iso3", "country", "first_year", "first_value", "last_year", "last_value", "change", "source", "source_url", "collected"]];
  for (const i of r.indicators) for (const iso of r.spec.countries) {
    const c = i.cells[iso];
    rows.push([i.title, i.unit, iso, name(iso), c.start?.[0] ?? null, c.start?.[1] ?? null, c.end?.[0] ?? null, c.end?.[1] ?? null, c.change, i.provider, i.url, i.collected]);
  }
  return rows;
}

/** Plain-text digest passed to the Research Assistant as report context. */
export function reportDigest(r: Report, name: (iso: string) => string): string {
  return [r.title, ...r.summary, ...r.indicators.map(i => `${i.title} (${i.unit}, ${i.provider}): ` + r.spec.countries.map(c => { const e = i.cells[c].end; return `${name(c)} ${e ? `${fmt(e[1])} in ${e[0]}` : "no data"}`; }).join("; ") + ". " + i.observations.join(" "))].join("\n");
}
export const REPORT_KEY = "aegisgrid:report-context";
