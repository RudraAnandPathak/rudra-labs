import type { Analysis, ChecklistItem, CompanyProfile, Entry } from "../core/types";
import { CHECKLIST_CATEGORIES, FIELD_KEYS } from "../core/types";
import { evaluateEligibility, eligibilityCounts, ELIGIBILITY_LABELS, ELIGIBILITY_NOTICE, hasEntries } from "../core/eligibility";
import { assessBid, RECOMMENDATION_LABELS, BID_BASIS } from "../core/bid";
import { collectDeadlines } from "../core/deadlines";
import { formatDate } from "../core/dates";
import { formatRupees } from "../core/money";
import { progress } from "../core/checklist";

/** A format-neutral report. The PDF and DOCX writers both render this, so the two never disagree. */
export type Block =
  | { t: "h1" | "h2" | "h3"; text: string }
  | { t: "p"; text: string; muted?: boolean }
  | { t: "bullets"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][]; widths?: number[] }
  | { t: "note"; text: string };
export interface ReportModel { title: string; subtitle: string; fileName: string; generated: string; blocks: Block[] }

const ascii = (s: string) => s.replace(/₹\s?/g, "Rs. ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[^\x09\x0a\x0d\x20-\x7e -ÿ]/g, "");
const refs = (e: Entry) => [...new Set(e.evidence.map((x) => x.page))].map((p) => `p.${p}`).join(" ");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}...` : s);

export interface ReportInput { fileName: string; title: string; analysis: Analysis; profile: CompanyProfile | null; checklist: ChecklistItem[]; estValue?: number | null; now?: Date }

export function buildReport(inp: ReportInput): ReportModel {
  const { analysis: a, profile, checklist } = inp;
  const now = inp.now ?? new Date();
  const b: Block[] = [];
  const first = (k: (typeof FIELD_KEYS)[number]) => a.fields[k].entries[0];

  b.push({ t: "note", text: "This report was produced by TenderLens from the document named above. It is an aid to reading the tender, not legal, financial or procurement advice, and not an official eligibility decision. Values marked with a page reference come from that page of the document. Always read the original tender and confirm with the issuing authority." });

  // Executive summary
  b.push({ t: "h1", text: "Executive summary" });
  if (a.aiSummary) {
    b.push({ t: "p", text: ascii(a.aiSummary.text) });
    b.push({ t: "p", muted: true, text: `AI-written summary (Google Gemini${a.aiSummary.model ? `, ${a.aiSummary.model}` : ""}), generated from the extracted facts in this report. Check it against the sources below.` });
  } else {
    b.push({ t: "p", text: "No AI summary was generated for this tender. The key facts found in the document are listed below." });
  }
  const facts: string[] = [];
  const put = (label: string, e?: Entry) => facts.push(`${label}: ${e ? `${clip(ascii(e.text), 220)} (${refs(e)})` : "Not specified"}`);
  put("Title", first("title")); put("Issuing authority", first("authority")); put("Reference", first("referenceNo")); put("Estimated value", first("estimatedValue")); put("EMD", first("emd")); put("Submission deadline", first("submissionDeadline"));
  b.push({ t: "bullets", items: facts });

  // Details
  b.push({ t: "h1", text: "Extracted tender details" });
  b.push({ t: "table", head: ["Detail", "What the tender says", "Source"], widths: [0.24, 0.62, 0.14], rows: FIELD_KEYS.map((k) => {
    const f = a.fields[k];
    if (!f.entries.length) return [f.label, "Not specified", "-"];
    return [f.label, f.entries.slice(0, 4).map((e) => clip(ascii(e.text), 260) + (e.origin === "ai" ? " [AI-interpreted]" : "")).join("\n"), [...new Set(f.entries.slice(0, 4).flatMap((e) => e.evidence.map((x) => `p.${x.page}`)))].join(" ")];
  }) });

  // Eligibility
  b.push({ t: "h1", text: "Eligibility comparison" });
  b.push({ t: "note", text: ascii(ELIGIBILITY_NOTICE) });
  const ready = !!profile && hasEntries(profile);
  const elig = ready ? evaluateEligibility(a.requirements, profile, inp.estValue ?? undefined) : null;
  if (!elig) b.push({ t: "p", text: "No company profile was entered, so no comparison was made. The clauses TenderLens found are listed with the status Needs verification." });
  const results = elig ?? evaluateEligibility(a.requirements, null, inp.estValue ?? undefined);
  if (elig) { const c = eligibilityCounts(elig); b.push({ t: "p", text: `Based on figures entered by the user (unverified): ${c.satisfied} appear satisfied, ${c.potentially} potentially satisfied, ${c.not_satisfied} not satisfied, ${c.verify} need verification.` }); }
  if (results.length) b.push({ t: "table", head: ["Clause", "Status", "Reason", "Source"], widths: [0.34, 0.15, 0.37, 0.14], rows: results.map((r) => { const q = a.requirements.find((x) => x.id === r.requirementId)!; return [clip(ascii(q.text), 240), ELIGIBILITY_LABELS[r.status], clip(ascii(r.reason), 240), [...new Set(q.evidence.map((e) => `p.${e.page}`))].join(" ")]; }) });
  else b.push({ t: "p", text: "No eligibility clauses were recognised in this document." });

  // Bid
  const bid = assessBid({ analysis: a, eligibility: elig, checklist: checklist.length ? { done: checklist.filter((i) => i.done).length, total: checklist.length } : null, now: now.getTime() });
  b.push({ t: "h1", text: "Bid / no-bid indication" });
  b.push({ t: "p", text: `${RECOMMENDATION_LABELS[bid.recommendation]}. ${ascii(bid.headline)}` });
  b.push({ t: "note", text: ascii(BID_BASIS) });
  b.push({ t: "table", head: ["Factor", "Rating", "Why"], widths: [0.25, 0.15, 0.6], rows: bid.factors.map((f) => [f.label, f.rating, clip(ascii(f.reason), 260)]) });
  for (const [h, items] of [["Strengths", bid.strengths], ["Weaknesses", bid.weaknesses], ["Missing information or requirements", bid.missing], ["Suggested next steps", bid.nextSteps]] as const) { b.push({ t: "h3", text: h }); b.push(items.length ? { t: "bullets", items: items.map(ascii) } : { t: "p", text: "None identified from the information available.", muted: true }); }

  // Risks
  b.push({ t: "h1", text: "Clauses to read carefully" });
  b.push(a.risks.length ? { t: "table", head: ["Clause", "Attention", "Note", "Source"], widths: [0.28, 0.12, 0.45, 0.15], rows: a.risks.map((r) => [ascii(r.title), r.severity, clip(ascii(r.interpretation), 260), [...new Set(r.evidence.map((e) => `p.${e.page}`))].join(" ")]) } : { t: "p", text: "No clause matched the risk checks. That does not mean there are none." });

  // Deadlines
  b.push({ t: "h1", text: "Deadlines" });
  const dls = collectDeadlines([{ id: "x", title: inp.title, analysis: a }], now.getTime());
  b.push(dls.length ? { t: "table", head: ["Event", "Date stated in the tender", "Status on the day of this report", "Source"], widths: [0.26, 0.27, 0.32, 0.15], rows: dls.map((d) => [d.kindLabel, `${formatDate(d.iso)}${d.hasTime ? "" : " (no time stated)"}`, d.statusLabel, [...new Set(d.evidence.map((e) => `p.${e.page}`))].join(" ")]) } : { t: "p", text: "The tender does not state any dates TenderLens could read. No date has been assumed." });

  // Checklist
  b.push({ t: "h1", text: "Compliance checklist" });
  if (!checklist.length) b.push({ t: "p", text: "No checklist has been created for this tender yet." });
  else {
    const pr = progress(checklist);
    b.push({ t: "p", text: `${pr.done} of ${pr.total} items complete (${pr.pct}%).` });
    for (const c of CHECKLIST_CATEGORIES) { const l = checklist.filter((i) => i.category === c); if (l.length) { b.push({ t: "h3", text: `${c} (${l.filter((i) => i.done).length}/${l.length})` }); b.push({ t: "bullets", items: l.map((i) => `[${i.done ? "x" : " "}] ${ascii(i.text)}${i.custom ? " (added by you)" : ""}`) }); } }
  }
  return { title: "TenderLens Tender Report", subtitle: ascii(inp.title), fileName: ascii(inp.fileName), generated: now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST", blocks: b };
}

export function reportCsv(inp: ReportInput): (string | number)[][] {
  const a = inp.analysis;
  const rows: (string | number)[][] = [["Section", "Item", "Value", "Source page", "Origin"]];
  for (const k of FIELD_KEYS) { const f = a.fields[k]; if (!f.entries.length) rows.push(["Details", f.label, "Not specified", "", ""]); for (const e of f.entries) rows.push(["Details", f.label, e.text, [...new Set(e.evidence.map((x) => x.page))].join(" "), e.origin === "ai" ? "AI-interpreted" : "Document"]); }
  for (const r of a.requirements) rows.push(["Eligibility clause", r.label, r.text, [...new Set(r.evidence.map((x) => x.page))].join(" "), r.origin === "ai" ? "AI-interpreted" : "Document"]);
  for (const r of a.risks) rows.push(["Risk", r.title, r.interpretation, [...new Set(r.evidence.map((x) => x.page))].join(" "), "Rules"]);
  for (const i of inp.checklist) rows.push(["Checklist", i.category, `${i.done ? "[done] " : "[open] "}${i.text}`, i.sourceRef ?? "", i.custom ? "Added by you" : "Document"]);
  return rows;
}
export { formatRupees };
