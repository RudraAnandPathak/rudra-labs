import { deadlineStatus, formatDate } from "./dates";
import { eligibilityCounts } from "./eligibility";
import { formatCompact } from "./money";
import type { Analysis, EligibilityResult, Evidence, Risk } from "./types";

export type Rating = "favourable" | "caution" | "unfavourable" | "unknown";
export interface BidFactor { key: string; label: string; rating: Rating; reason: string; refs: Evidence[] }
export type Recommendation = "bid_feasible" | "bid_with_caution" | "no_bid_indicated" | "insufficient_info";
export interface BidAssessment {
  recommendation: Recommendation;
  headline: string;
  factors: BidFactor[];
  strengths: string[];
  weaknesses: string[];
  missing: string[];
  risks: Risk[];
  nextSteps: string[];
  basis: string;
}
export const RECOMMENDATION_LABELS: Record<Recommendation, string> = {
  bid_feasible: "Bidding looks feasible", bid_with_caution: "Bid only after resolving the cautions", no_bid_indicated: "No-bid indicated", insufficient_info: "Not enough information yet",
};
export const BID_BASIS = "This is a rule-based decision aid built from the tender text and your own entries. It does not predict whether you would win, and it does not replace reading the tender and taking professional advice.";

const COMPLEX = /\b(?:integration|customi[sz]ation|migration|sla\b|24\s*[x×]\s*7|proof of concept|poc\b|demonstration|demo\b|site survey|nabl|oem|amc\b|annual maintenance|warranty|interoperab|cyber|security audit|stqc|cert-in|data centre|data center)\b/gi;

export interface BidInput { analysis: Analysis; eligibility: EligibilityResult[] | null; checklist: { done: number; total: number } | null; now?: number }

export function assessBid({ analysis: a, eligibility, checklist, now = Date.now() }: BidInput): BidAssessment {
  const factors: BidFactor[] = [];
  const f = a.fields;
  const reqsOf = (kinds: string[]) => new Set(a.requirements.filter((r) => kinds.includes(r.kind)).map((r) => r.id));
  const sub = (ids: Set<string>) => (eligibility ?? []).filter((e) => ids.has(e.requirementId));
  const rate = (rs: EligibilityResult[], none: string): { rating: Rating; reason: string } => {
    if (!eligibility) return { rating: "unknown", reason: "Enter your company details to compare." };
    if (!rs.length) return { rating: "unknown", reason: none };
    const c = eligibilityCounts(rs);
    if (c.not_satisfied) return { rating: "unfavourable", reason: `${c.not_satisfied} of ${rs.length} condition${rs.length === 1 ? "" : "s"} not met by your entries.` };
    if (c.verify || c.potentially) return { rating: "caution", reason: `${c.verify + c.potentially} of ${rs.length} still need confirmation.` };
    return { rating: "favourable", reason: `All ${rs.length} appear satisfied from your entries.` };
  };

  // Eligibility overall
  const elig = a.requirements.length ? (() => { const r = rate(eligibility ?? [], ""); return r; })() : { rating: "unknown" as Rating, reason: "No eligibility conditions were extracted from the document." };
  factors.push({ key: "eligibility", label: "Eligibility", ...elig, refs: a.requirements.slice(0, 2).flatMap((r) => r.evidence.slice(0, 1)) });
  // Financial
  const fin = rate(sub(reqsOf(["turnover", "net_worth"])), "No financial qualification was extracted.");
  const emd = f.emd.entries[0]; const ps = f.performanceSecurity.entries[0]; const val = f.estimatedValue.entries[0]?.amount;
  const money = [emd?.amount ? `EMD ${formatCompact(emd.amount)}` : emd?.pct ? `EMD ${emd.pct}% of the estimate` : null, ps?.pct ? `performance security ${ps.pct}%${val ? ` (about ${formatCompact(Math.round((ps.pct / 100) * val))})` : ""}` : ps?.amount ? `performance security ${formatCompact(ps.amount)}` : null].filter(Boolean);
  factors.push({ key: "financial", label: "Financial requirements", rating: fin.rating, reason: `${fin.reason}${money.length ? ` Funds to commit: ${money.join(", ")}.` : ""}`, refs: [...(f.financialQualification.entries[0]?.evidence ?? []), ...(emd?.evidence ?? [])].slice(0, 2) });
  // Experience
  const ex = rate(sub(reqsOf(["experience_years", "similar_work"])), "No experience requirement was extracted.");
  factors.push({ key: "experience", label: "Experience requirements", ...ex, refs: f.experience.entries[0]?.evidence ?? [] });
  // Documentation readiness
  if (!checklist || checklist.total === 0) factors.push({ key: "docs", label: "Documentation readiness", rating: "unknown", reason: "Open the checklist and tick what you already have.", refs: [] });
  else { const pct = Math.round((checklist.done / checklist.total) * 100); factors.push({ key: "docs", label: "Documentation readiness", rating: pct >= 80 ? "favourable" : pct >= 40 ? "caution" : "unfavourable", reason: `${checklist.done} of ${checklist.total} checklist items done (${pct}%).`, refs: [] }); }
  // Deadline
  const dl = f.submissionDeadline.entries.find((e) => e.iso);
  if (!dl?.iso) factors.push({ key: "deadline", label: "Submission deadline", rating: "unknown", reason: "No submission deadline was found in the document.", refs: [] });
  else { const s = deadlineStatus(dl.iso, now); factors.push({ key: "deadline", label: "Submission deadline", rating: s.state === "passed" ? "unfavourable" : s.state === "today" || s.state === "urgent" ? "caution" : "favourable", reason: `${formatDate(dl.iso)}: ${s.label}.${s.state === "passed" ? " Check the portal for an extension." : ""}`, refs: dl.evidence }); }
  // Technical complexity (indicator only)
  const techText = [...f.technicalQualification.entries, ...f.scopeOfWork.entries].map((e) => e.text).join(" ");
  const hits = new Set((techText.match(COMPLEX) ?? []).map((x) => x.toLowerCase())).size;
  const tScore = f.technicalQualification.entries.length + hits + a.requirements.filter((r) => r.kind === "other").length;
  const level = tScore <= 3 ? "low" : tScore <= 8 ? "moderate" : "high";
  factors.push({ key: "technical", label: "Technical complexity", rating: f.technicalQualification.entries.length + f.scopeOfWork.entries.length === 0 ? "unknown" : level === "high" ? "caution" : "favourable", reason: f.technicalQualification.entries.length + f.scopeOfWork.entries.length === 0 ? "No technical conditions or scope were extracted." : `Indicator: ${level} (${f.technicalQualification.entries.length} technical conditions, ${hits} complexity terms). This counts conditions in the text. It is not a judgement of your technical fit.`, refs: f.technicalQualification.entries[0]?.evidence ?? [] });
  // Risks
  const high = a.risks.filter((r) => r.severity === "high").length;
  factors.push({ key: "risks", label: "Potential risks", rating: !a.risks.length ? "unknown" : high >= 2 ? "unfavourable" : high === 1 || a.risks.filter((r) => r.severity === "medium").length >= 3 ? "caution" : "favourable", reason: a.risks.length ? `${a.risks.length} flagged: ${high} high, ${a.risks.filter((r) => r.severity === "medium").length} medium, ${a.risks.filter((r) => r.severity === "low").length} low.` : "No risk clauses were flagged by the rules. That does not mean there are none.", refs: a.risks[0]?.evidence ?? [] });

  const by = (r: Rating) => factors.filter((x) => x.rating === r);
  const deadlinePassed = factors.find((x) => x.key === "deadline")?.rating === "unfavourable";
  const eligBlocked = factors.find((x) => x.key === "eligibility")?.rating === "unfavourable" || factors.find((x) => x.key === "financial")?.rating === "unfavourable" || factors.find((x) => x.key === "experience")?.rating === "unfavourable";
  let recommendation: Recommendation; let headline: string;
  if (deadlinePassed) { recommendation = "no_bid_indicated"; headline = "The submission deadline in this document has passed. Unless the portal shows an extension, bidding is not possible."; }
  else if (eligBlocked) { recommendation = "no_bid_indicated"; headline = "At least one stated condition is not met by your entries. Check whether the entry is complete before deciding."; }
  else if (!eligibility && !a.requirements.length) { recommendation = "insufficient_info"; headline = "No eligibility conditions were extracted, so there is little to assess. Read the document directly."; }
  else if (!eligibility || by("unknown").length >= 3) { recommendation = "insufficient_info"; headline = "Add your company details and tick the checklist to get a useful assessment."; }
  else if (by("unfavourable").length || by("caution").length >= 2) { recommendation = "bid_with_caution"; headline = "Nothing rules you out, but several points need work before you commit."; }
  else { recommendation = "bid_feasible"; headline = "Your entries appear to meet the stated conditions. Verify them against original records before bidding."; }

  const strengths = factors.filter((x) => x.rating === "favourable").map((x) => `${x.label}: ${x.reason}`);
  const weaknesses = factors.filter((x) => x.rating === "unfavourable" || x.rating === "caution").map((x) => `${x.label}: ${x.reason}`);
  const missing = (eligibility ?? []).filter((e) => e.status === "not_satisfied" || e.status === "verify").map((e) => { const r = a.requirements.find((x) => x.id === e.requirementId); return r ? `${r.label}: ${e.reason}` : e.reason; }).filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 12);
  const next: string[] = [];
  if (deadlinePassed) next.push("Check the issuing portal for a corrigendum or extended deadline before dropping this tender.");
  else {
    const clar = f.importantDates.entries.find((e) => e.dateKind === "clarification" && e.iso); const pre = f.importantDates.entries.find((e) => e.dateKind === "prebid" && e.iso);
    if (pre?.iso && deadlineStatus(pre.iso, now).state !== "passed") next.push(`Attend or plan for the pre-bid meeting on ${formatDate(pre.iso)}.`);
    if (clar?.iso && deadlineStatus(clar.iso, now).state !== "passed") next.push(`Send clarification questions before ${formatDate(clar.iso)}.`);
    if (!eligibility) next.push("Enter your company details in the Eligibility tab.");
    if (emd) next.push(emd.amount ? `Arrange the EMD of ${formatCompact(emd.amount)} (or confirm an exemption applies to you).` : "Confirm the EMD amount and any exemption that applies to you.");
    if (checklist && checklist.done < checklist.total) next.push(`Complete the ${checklist.total - checklist.done} open checklist item${checklist.total - checklist.done === 1 ? "" : "s"}.`);
    if (high) next.push("Read the high-severity clauses in the risk list and decide whether you can accept them.");
    next.push("Verify every entry you made against original certificates and records.");
  }
  return { recommendation, headline, factors, strengths, weaknesses, missing, risks: a.risks, nextSteps: next, basis: BID_BASIS };
}
