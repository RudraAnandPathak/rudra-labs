import type { Bill, HistoryPoint, Tariff, VerificationResult, FindingStatus } from "../schema";
import { UNIT_LABEL } from "../schema";
import { verifyBill } from "../verify";
import { analyze, composition, toPoints } from "../analytics";
import { forecastNext, METHOD_LABEL } from "../forecast";
import { computeTariff } from "../tariff";
import { findInsights } from "../savings";
import { formatMoney, formatNumber, pct } from "../money";
import { longDate, monthLabel } from "../dates";
import { explainCategory } from "../glossary";

export interface ReportSection {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: { head: string[]; rows: string[][]; align?: ("l" | "r")[] };
  chart?: { title: string; unit: string; points: { label: string; value: number }[] };
  status?: FindingStatus | "info";
}

export interface ReportModel {
  title: string;
  subtitle: string;
  generatedAt: string;
  utility: Bill["utility"];
  sections: ReportSection[];
  disclaimer: string;
}

export const STATUS_LABEL: Record<FindingStatus, string> = {
  verified_discrepancy: "Verified mathematical discrepancy",
  potential_anomaly: "Potential anomaly",
  missing_information: "Missing information",
  unverified_tariff_discrepancy: "Unverified tariff discrepancy",
  no_discrepancy: "No discrepancy found",
};

export const DISCLAIMER =
  "BillSage checks the arithmetic on the bill you provide and compares it with tariffs you configured or imported. It does not know what your provider is permitted to charge, and it cannot confirm an overcharge. Forecasts and savings are estimates. Use this report to ask your provider for an explanation.";

export interface ReportInput {
  bill: Bill;
  history?: HistoryPoint[];
  tariff?: Tariff | null;
  verification?: VerificationResult;
  now?: Date;
}

export function buildReport(input: ReportInput): ReportModel {
  const { bill, tariff } = input;
  const verification = input.verification ?? verifyBill(bill, { tariff: tariff ?? undefined });
  const u = UNIT_LABEL[bill.utility];
  const sections: ReportSection[] = [];
  const period = bill.periodStart && bill.periodEnd ? `${longDate(bill.periodStart)} to ${longDate(bill.periodEnd)}` : bill.periodEnd ? `ending ${longDate(bill.periodEnd)}` : "not stated";

  sections.push({ id: "summary", title: "Summary", paragraphs: [verification.headline], bullets: (Object.keys(STATUS_LABEL) as FindingStatus[]).filter((s) => verification.counts[s] > 0).map((s) => `${STATUS_LABEL[s]}: ${verification.counts[s]}`), status: "info" });

  sections.push({
    id: "details",
    title: "Bill details",
    table: {
      head: ["Field", "Value"],
      rows: [
        ["Utility", bill.utility],
        ["Provider", bill.provider ?? "Not stated"],
        ["Account number", bill.accountNumber ?? "Not stated"],
        ["Billing period", period],
        ["Due date", bill.dueDate ? longDate(bill.dueDate) : "Not stated"],
        [`Units billed (${u})`, bill.unitsConsumed != null ? formatNumber(bill.unitsConsumed) : "Not stated"],
        ["Current charges as printed", bill.statedCurrentCharges != null ? formatMoney(bill.statedCurrentCharges) : "Not stated"],
        ["Total payable as printed", bill.statedTotalPayable != null ? formatMoney(bill.statedTotalPayable) : "Not stated"],
      ],
    },
  });

  const comp = composition([bill]);
  sections.push(
    comp.length
      ? { id: "breakdown", title: "Charge breakdown", table: { head: ["Charge", "Amount", "What it is"], align: ["l", "r", "l"], rows: bill.charges.map((c) => [c.label, formatMoney(c.amount), explainCategory(c.category)]) }, chart: { title: "Charges by category (current period)", unit: "INR", points: comp.filter((s) => s.amount > 0).map((s) => ({ label: s.category.replace("_", " "), value: s.amount })) } }
      : { id: "breakdown", title: "Charge breakdown", paragraphs: ["No itemised charges were provided, so the bill cannot be broken down."] },
  );

  sections.push({
    id: "verification",
    title: "Calculation verification",
    paragraphs: ["Each check is arithmetic on the figures printed on the bill. Differences within the rounding tolerance are not reported as errors."],
    table: { head: ["Check", "Result", "Detail"], rows: verification.findings.map((f) => [f.title, STATUS_LABEL[f.status], f.message]) },
  });
  const steps = verification.findings.filter((f) => f.status !== "no_discrepancy" && f.steps.length);
  sections.push({ id: "steps", title: "How the numbers were checked", bullets: steps.length ? steps.flatMap((f) => [`${f.title}:`, ...f.steps.map((s) => `   ${s}`)]) : ["No check produced a difference that needs explaining."] });

  const pts = toPoints([...(input.history ?? [])].filter((h) => h.utility === bill.utility));
  const a = analyze(pts);
  sections.push(
    pts.length
      ? {
          id: "analytics",
          title: "Consumption analytics",
          paragraphs: a.notes,
          table: { head: ["Measure", "Value"], rows: [["Entries", String(a.count)], [`Average per bill (${u})`, a.avgUnitsPerBill != null ? formatNumber(a.avgUnitsPerBill) : "n/a"], ["Highest", a.highest ? `${monthLabel(a.highest.key)}: ${formatNumber(a.highest.units)} ${u}` : "n/a"], ["Lowest", a.lowest ? `${monthLabel(a.lowest.key)}: ${formatNumber(a.lowest.units)} ${u}` : "n/a"], ["Trend", a.trend.replace("_", " ")]] },
          chart: { title: `Units per billing period (${u})`, unit: u, points: pts.map((p) => ({ label: monthLabel(p.key), value: p.units })) },
        }
      : { id: "analytics", title: "Consumption analytics", paragraphs: ["No consumption history has been added. Upload more bills or import a CSV to see averages and trends. BillSage does not make up history."] },
  );

  const fc = pts.length ? forecastNext(pts, { tariff: tariff ?? null, sanctionedLoadKw: bill.sanctionedLoadKw ?? null }) : null;
  sections.push(
    fc && fc.status === "ok" && fc.units
      ? {
          id: "forecast",
          title: "Forecast",
          paragraphs: [`Next period (${fc.targetPeriod ? monthLabel(fc.targetPeriod.monthKey) : "next"}): about ${formatNumber(fc.units.mid)} ${u}, likely between ${formatNumber(fc.units.low)} and ${formatNumber(fc.units.high)} ${u}.${fc.cost ? ` Estimated cost ${formatMoney(fc.cost.mid)} (${formatMoney(fc.cost.low)} to ${formatMoney(fc.cost.high)}).` : " No cost estimate: add a tariff or bills with amounts."}`, `Method: ${fc.method ? METHOD_LABEL[fc.method] : "n/a"}. Confidence: ${fc.confidence}.`],
          bullets: fc.assumptions,
        }
      : { id: "forecast", title: "Forecast", paragraphs: [fc?.message ?? "A forecast needs at least three billing periods of history."] },
  );

  if (tariff && bill.unitsConsumed != null) {
    const t = computeTariff(tariff, { units: bill.unitsConsumed, sanctionedLoadKw: bill.sanctionedLoadKw });
    sections.push({ id: "tariff", title: "Tariff comparison", paragraphs: [`Compared with "${tariff.name}" (${tariff.source.kind === "official" ? "official source" : tariff.source.kind === "document" ? "imported from a document" : "entered by you"}${tariff.source.effectiveFrom ? `, effective ${longDate(tariff.source.effectiveFrom)}` : ""}). Differences here are unverified: the tariff may not apply to this bill.`, `Tariff total ${formatMoney(t.total)} against ${bill.statedCurrentCharges != null ? formatMoney(bill.statedCurrentCharges) : "no printed current charges"}.`, ...t.warnings], table: { head: ["Line", "Amount", "Working"], align: ["l", "r", "l"], rows: t.lines.map((l) => [l.label, formatMoney(l.amount), l.formula]) } });
  } else sections.push({ id: "tariff", title: "Tariff comparison", paragraphs: ["Unavailable: no tariff has been configured. BillSage does not ship tariff rates it cannot source. Add a tariff in the Tariffs section to compare."] });

  const insights = findInsights(pts);
  sections.push({ id: "savings", title: "Savings opportunities", bullets: insights.length ? insights.map((i) => `${i.title}. ${i.message}`) : ["No unusual consumption was found in the history provided."], paragraphs: ["These are observations from your own history. Any saving shown elsewhere is an estimate."] });

  sections.push({ id: "limits", title: "Assumptions and limitations", bullets: ["Only figures printed on the document you provided are checked.", "A mismatch can come from a misread value. Review extracted fields before relying on any result.", "Providers may apply rules, rounding or adjustments that are not printed on the bill.", `Rounding tolerance used: ${formatMoney(1)}.`, ...(fc?.assumptions ?? [])] });
  sections.push({ id: "sources", title: "Data sources and disclaimer", paragraphs: [DISCLAIMER, `Report generated ${(input.now ?? new Date()).toISOString().slice(0, 10)}.`], status: "info" });

  return { title: "BillSage bill analysis", subtitle: `${bill.provider ?? "Utility"} ${bill.utility} bill, ${period}`, generatedAt: (input.now ?? new Date()).toISOString(), utility: bill.utility, sections, disclaimer: DISCLAIMER };
}

