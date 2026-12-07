import type { State } from "../client/store";
import { analyzeSoil, LEVEL_LABEL } from "../soil";
import { generateCalendar } from "../calendar";
import { calculateEconomics, COST_LABEL } from "../economics";

type Cell = string | number | null;
export function csvRows(id: string, s: State, L: "en" | "hi"): { title: string; columns: string[]; rows: Cell[][] } | null {
  const hi = L === "hi";
  if (id === "soil" && s.soil) { const a = analyzeSoil(s.soil.values); return { title: "krishimitra-soil", columns: [hi ? "जाँच" : "Test", hi ? "मान" : "Value", hi ? "इकाई" : "Unit", hi ? "स्तर" : "Level"], rows: a.results.map((r) => [r.name[L], r.value, r.unit, LEVEL_LABEL[r.level][L]]) }; }
  if (id === "market" && s.imported) return { title: "krishimitra-market", columns: ["date", "commodity", "state", "district", "market", "min_rs_per_quintal", "max_rs_per_quintal", "modal_rs_per_quintal"], rows: s.imported.prices.map((p) => [p.date, p.commodity, p.state, p.district, p.market, p.minPrice, p.maxPrice, p.modalPrice]) };
  if (id === "calendar") return { title: "krishimitra-calendar", columns: [hi ? "फसल" : "Crop", hi ? "तारीख़" : "Date", hi ? "काम" : "Task", hi ? "पूरा" : "Done"], rows: s.calendars.flatMap((e) => { try { const p = generateCalendar(e.cropId, e.sowingDate, e.durationDays); return p.tasks.map((t) => [p.cropName[L], t.date, t.title[L], e.done.includes(t.id) ? (hi ? "हाँ" : "yes") : ""]); } catch { return []; } }) };
  if (id === "economics") return { title: "krishimitra-economics", columns: [hi ? "परिदृश्य" : "Scenario", hi ? "लागत" : "Cost item", "Rs"], rows: s.scenarios.flatMap((sc) => { try { const r = calculateEconomics(sc); return [...r.costBreakdown.map((c) => [r.name, COST_LABEL[c.key][L], c.amount] as Cell[]), [r.name, hi ? "कुल आय" : "Revenue", r.grossRevenue] as Cell[], [r.name, hi ? "शुद्ध" : "Net", r.netRevenue] as Cell[]]; } catch { return []; } }) };
  return null;
}
