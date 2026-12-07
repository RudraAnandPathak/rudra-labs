import { deadlineStatus, formatDate } from "./dates";
import { formatCompact } from "./money";
import type { Analysis, Requirement } from "./types";

export interface CompareInput { id: string; title: string; analysis: Analysis }
export interface Cell { text: string; num?: number; present: boolean; page?: number }
export interface CompareRow { key: string; label: string; cells: Cell[]; numeric?: boolean; unit?: string }
export interface Comparison { rows: CompareRow[]; differences: string[]; titles: string[] }

const nz = (s?: string) => (s && s.trim() ? s : "Not specified");
const first = (a: Analysis, k: keyof Analysis["fields"]) => a.fields[k].entries[0];
const reqs = (a: Analysis, kind: Requirement["kind"]) => a.requirements.filter((r) => r.kind === kind && r.strength !== "preferred");

export function compareTenders(items: CompareInput[], now = Date.now()): Comparison {
  const label = (i: CompareInput) => i.title.length > 48 ? i.title.slice(0, 46) + "…" : i.title;
  const rows: CompareRow[] = [];
  const row = (key: string, lab: string, f: (a: Analysis) => Cell, extra: Partial<CompareRow> = {}) => rows.push({ key, label: lab, cells: items.map((i) => f(i.analysis)), ...extra });
  const money = (e?: { amount?: number; pct?: number; text: string; evidence: { page: number }[] }): Cell => e ? { text: e.amount ? formatCompact(e.amount) : e.pct ? `${e.pct}% (${nz(e.text)})` : nz(e.text), num: e.amount, present: true, page: e.evidence[0]?.page } : { text: "Not specified", present: false };
  row("value", "Estimated value", (a) => money(first(a, "estimatedValue")), { numeric: true, unit: "₹" });
  row("emd", "EMD", (a) => money(first(a, "emd")), { numeric: true, unit: "₹" });
  row("ps", "Performance security", (a) => money(first(a, "performanceSecurity")));
  row("turnover", "Turnover required", (a) => { const r = reqs(a, "turnover")[0]; return r ? { text: `${formatCompact(r.amount!)}${r.basis && r.basis !== "unspecified" ? ` (${r.basis.replace("_", " ")}${r.years ? `, ${r.years} yrs` : ""})` : r.years ? ` (${r.years} yrs)` : ""}`, num: r.amount, present: true, page: r.evidence[0]?.page } : { text: "Not specified", present: false }; }, { numeric: true, unit: "₹" });
  row("exp", "Experience required", (a) => { const y = reqs(a, "experience_years")[0]; const s = reqs(a, "similar_work")[0]; const parts = [y ? `${y.years} years in business` : "", s?.options?.length ? s.options.map((o) => `${o.count} similar @ ${o.pct ? o.pct + "%" : o.amount ? formatCompact(o.amount) : "?"}`).join(" / ") : s ? "similar work required" : ""].filter(Boolean); return parts.length ? { text: parts.join("; "), present: true, page: (y ?? s)?.evidence[0]?.page, num: y?.years } : { text: "Not specified", present: false }; });
  row("certs", "Certifications", (a) => { const c = [...new Set(reqs(a, "certification").map((r) => r.label))]; return c.length ? { text: c.join(", "), present: true, num: c.length } : { text: "None found", present: false }; });
  row("deadline", "Submission deadline", (a) => { const e = a.fields.submissionDeadline.entries.find((x) => x.iso); return e?.iso ? { text: `${formatDate(e.iso)} (${deadlineStatus(e.iso, now).label})`, present: true, num: Date.parse(e.iso + (e.iso.includes("T") ? ":00+05:30" : "T23:59:00+05:30")), page: e.evidence[0]?.page } : { text: "Not specified", present: false }; });
  row("duration", "Contract duration", (a) => { const e = first(a, "contractDuration"); return e ? { text: nz(e.text), present: true, page: e.evidence[0]?.page } : { text: "Not specified", present: false }; });
  row("payment", "Payment terms", (a) => { const e = first(a, "paymentTerms"); return e ? { text: nz(e.text), present: true, page: e.evidence[0]?.page } : { text: "Not specified", present: false }; });
  row("risks", "Major risks", (a) => { const hi = a.risks.filter((r) => r.severity === "high"); const md = a.risks.filter((r) => r.severity === "medium"); return a.risks.length ? { text: `${hi.length} high, ${md.length} medium, ${a.risks.length - hi.length - md.length} low${hi.length ? `: ${hi.map((r) => r.title).join("; ")}` : ""}`, present: true, num: hi.length * 3 + md.length } : { text: "None flagged", present: false, num: 0 }; }, { numeric: true });
  row("conds", "Eligibility conditions found", (a) => ({ text: `${a.requirements.filter((r) => r.strength !== "preferred").length}`, num: a.requirements.filter((r) => r.strength !== "preferred").length, present: true }), { numeric: true });

  const differences: string[] = [];
  const idxMax = (r: CompareRow, dir: 1 | -1) => { const v = r.cells.map((c, i) => ({ n: c.num, i })).filter((x) => x.n !== undefined && Number.isFinite(x.n)); if (v.length < 2) return -1; const best = v.reduce((m, x) => (dir * (x.n! - m.n!) > 0 ? x : m)); return v.every((x) => x.n === best.n) ? -1 : best.i; };
  const get = (k: string) => rows.find((r) => r.key === k)!;
  for (const [k, lab, dir, word] of [["value", "estimated value", 1, "highest"], ["emd", "EMD", 1, "highest"], ["turnover", "turnover requirement", 1, "highest"]] as const) {
    const i = idxMax(get(k), dir); if (i >= 0) differences.push(`${label(items[i])} has the ${word} ${lab}: ${get(k).cells[i].text}.`);
  }
  const di = idxMax(get("deadline"), -1); if (di >= 0) differences.push(`${label(items[di])} has the earliest submission deadline: ${get("deadline").cells[di].text}.`);
  const rk = idxMax(get("risks"), 1); if (rk >= 0) differences.push(`${label(items[rk])} carries the most flagged risk: ${get("risks").cells[rk].text}.`);
  const allCerts = items.map((i) => new Set(reqs(i.analysis, "certification").map((r) => r.label)));
  for (const c of new Set(allCerts.flatMap((s) => [...s]))) { const who = items.filter((_, i) => allCerts[i].has(c)); if (who.length < items.length) differences.push(`${c} is required only by ${who.map(label).join(", ")}.`); }
  const missing = items.filter((i) => !i.analysis.fields.submissionDeadline.entries.some((e) => e.iso)); if (missing.length) differences.push(`No submission deadline was found for ${missing.map(label).join(", ")}.`);
  if (!differences.length) differences.push("No clear numeric differences were found in the extracted fields. Compare the rows below.");
  return { rows, differences, titles: items.map(label) };
}
