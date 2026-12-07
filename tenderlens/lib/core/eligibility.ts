import { formatCompact } from "./money";
import type { CompanyProfile, EligibilityResult, EligibilityStatus, Requirement } from "./types";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const certCore = (s: string) => norm(s).replace(/20\d{2}$/, "");
export const hasEntries = (p: CompanyProfile) => !!(p.companyName || p.businessType || p.yearsInBusiness !== undefined || p.turnoverAvg !== undefined || p.turnoverLatest !== undefined || p.projects.length || p.certifications.length || p.registrations.length);

const REG_MATCH: Record<string, (p: CompanyProfile) => boolean | null> = {
  "GST registration": (p) => has(p, /gst/i), PAN: (p) => has(p, /\bpan\b/i),
  "MSME / Udyam registration": (p) => p.isMsme || has(p, /msme|udyam|nsic/i),
  "EPF registration": (p) => has(p, /epf|provident/i), "ESIC registration": (p) => has(p, /esi/i),
  "Contractor registration / enlistment": (p) => has(p, /contractor|class|enlist|pwd|cpwd/i),
  "Digital Signature Certificate (DSC)": (p) => has(p, /dsc|digital signature/i),
  "Startup recognition": (p) => p.isStartup || has(p, /startup|dpiit/i),
  "Make in India / local content": (p) => has(p, /make in india|local/i), "Trade licence": (p) => has(p, /trade licen/i), "Labour licence": (p) => has(p, /labou?r licen/i),
  "GeM registration": (p) => has(p, /gem/i),
};
function has(p: CompanyProfile, re: RegExp): boolean | null {
  if (p.registrations.length === 0 && !p.isMsme && !p.isStartup) return null; // nothing entered, so no conclusion
  return p.registrations.some((r) => re.test(r));
}

const R = (requirementId: string, status: EligibilityStatus, reason: string, userValue?: string): EligibilityResult => ({ requirementId, status, reason, userValue });

/**
 * Compares stated requirements with what the user typed. Everything on the user side is an unverified claim, so a result can say
 * "appears satisfied" but never "eligible". Missing input gives "needs verification", never a guess.
 */
export function evaluateEligibility(reqs: Requirement[], profile: CompanyProfile | null, estValue?: number, now = new Date()): EligibilityResult[] {
  const p = profile;
  const exemptions = reqs.filter((r) => /exempt|relax|waive/i.test(r.text));
  const exemptFor = (re: RegExp) => !!p && (p.isMsme || p.isStartup) && exemptions.some((r) => re.test(r.text));
  const year = now.getFullYear();
  return reqs.map((r): EligibilityResult => {
    if (!p || !hasEntries(p)) return R(r.id, "verify", "No company details entered yet. Add them in the Eligibility tab to compare.");
    switch (r.kind) {
      case "turnover": {
        const need = r.amount!; const basis = r.basis ?? "unspecified";
        if (p.turnoverAvg !== undefined) return p.turnoverAvg >= need ? R(r.id, "satisfied", `Your average turnover ${formatCompact(p.turnoverAvg)} is at or above the stated ${formatCompact(need)}.`, `Average ${formatCompact(p.turnoverAvg)}`) : exemptFor(/turnover/i) ? R(r.id, "potentially", `Below the stated ${formatCompact(need)}, but the tender mentions an exemption for MSMEs or startups. Check the conditions.`, `Average ${formatCompact(p.turnoverAvg)}`) : R(r.id, "not_satisfied", `Your average turnover ${formatCompact(p.turnoverAvg)} is below the stated ${formatCompact(need)}.`, `Average ${formatCompact(p.turnoverAvg)}`);
        if (p.turnoverLatest !== undefined) {
          if (p.turnoverLatest >= need) return R(r.id, "potentially", `Your latest-year turnover ${formatCompact(p.turnoverLatest)} meets ${formatCompact(need)}, but the tender needs ${basis === "average" ? "an average" : basis === "each_year" ? "each year" : "the stated basis"}${r.years ? ` over ${r.years} years` : ""}. Enter your average to confirm.`, `Latest year ${formatCompact(p.turnoverLatest)}`);
          if (basis === "each_year") return R(r.id, "not_satisfied", `The tender needs ${formatCompact(need)} in each year and your latest year is ${formatCompact(p.turnoverLatest)}.`, `Latest year ${formatCompact(p.turnoverLatest)}`);
          return R(r.id, "verify", `Your latest year ${formatCompact(p.turnoverLatest)} is below ${formatCompact(need)}, but other years may differ. Enter your average to decide.`, `Latest year ${formatCompact(p.turnoverLatest)}`);
        }
        return R(r.id, "verify", "No turnover entered.");
      }
      case "net_worth": {
        if (p.netWorth === undefined) return R(r.id, "verify", "No net worth entered.");
        if (r.amount === undefined) return p.netWorth > 0 ? R(r.id, "satisfied", "The tender asks for a positive net worth and you entered a positive figure.", formatCompact(p.netWorth)) : R(r.id, "not_satisfied", "The tender asks for a positive net worth.", formatCompact(p.netWorth));
        return p.netWorth >= r.amount ? R(r.id, "satisfied", `Your net worth ${formatCompact(p.netWorth)} is at or above ${formatCompact(r.amount)}.`, formatCompact(p.netWorth)) : R(r.id, "not_satisfied", `Your net worth ${formatCompact(p.netWorth)} is below ${formatCompact(r.amount)}.`, formatCompact(p.netWorth));
      }
      case "experience_years": {
        if (p.yearsInBusiness === undefined) return R(r.id, "verify", "Years in business not entered.");
        const ok = p.yearsInBusiness >= r.years!;
        if (ok) return R(r.id, "satisfied", `You entered ${p.yearsInBusiness} years; the tender asks for ${r.years}. Confirm the experience is in the same line of work.`, `${p.yearsInBusiness} years`);
        return exemptFor(/experience/i) ? R(r.id, "potentially", `Below ${r.years} years, but the tender mentions an exemption for MSMEs or startups. Check the conditions.`, `${p.yearsInBusiness} years`) : R(r.id, "not_satisfied", `You entered ${p.yearsInBusiness} years; the tender asks for ${r.years}.`, `${p.yearsInBusiness} years`);
      }
      case "similar_work": {
        const opts = r.options ?? [];
        const similar = p.projects.filter((x) => x.similar);
        if (!opts.length) return R(r.id, "verify", "The similar-work rule could not be read into a number. Check the clause.");
        if (!p.projects.length) return R(r.id, "verify", "No past projects entered.");
        const results = opts.map((o) => {
          const threshold = o.amount ?? (o.pct !== undefined && estValue ? (o.pct / 100) * estValue : undefined);
          if (threshold === undefined) return { o, threshold, met: 0, metUndated: 0 };
          const yearOk = (y?: number): boolean | undefined => (r.lookback === undefined ? true : y === undefined ? undefined : y >= year - r.lookback);
          const big = similar.filter((x) => x.value !== undefined && x.value >= threshold);
          return { o, threshold, met: big.filter((x) => yearOk(x.year) === true).length, metUndated: big.filter((x) => yearOk(x.year) === undefined).length };
        });
        if (results.some((x) => x.threshold === undefined)) return R(r.id, "verify", "The tender states the value as a share of the estimated cost, which was not found in the document, so the amount cannot be worked out.");
        const full = results.find((x) => x.met >= x.o.count);
        if (full) return R(r.id, "satisfied", `You entered ${full.met} similar project${full.met === 1 ? "" : "s"} at or above ${formatCompact(full.threshold!)}, which meets the option of ${full.o.count} project${full.o.count === 1 ? "" : "s"}.`, `${similar.length} similar project${similar.length === 1 ? "" : "s"}`);
        const lenient = results.find((x) => x.met + x.metUndated >= x.o.count);
        if (lenient) return R(r.id, "potentially", `Enough projects meet ${formatCompact(lenient.threshold!)}, but some have no year, so the look-back of ${r.lookback} years cannot be checked.`, `${similar.length} similar project${similar.length === 1 ? "" : "s"}`);
        const near = results.map((x) => `${x.o.count} at ≥ ${formatCompact(x.threshold!)}`).join(" or ");
        if (similar.some((x) => x.value === undefined)) return R(r.id, "verify", `Some similar projects have no value entered. The tender needs ${near}.`);
        return R(r.id, "not_satisfied", `The tender needs ${near}. Your entered similar projects do not reach any option.`, `${similar.length} similar project${similar.length === 1 ? "" : "s"}`);
      }
      case "certification": {
        if (!p.certifications.length) return R(r.id, r.strength === "preferred" ? "verify" : "verify", "No certifications entered.");
        const core = certCore(r.label);
        const hit = p.certifications.find((c) => certCore(c).includes(core) || core.includes(certCore(c)) && certCore(c).length > 4);
        if (hit) return R(r.id, "satisfied", `You listed "${hit}". Keep a valid copy ready, since validity is checked on submission.`, hit);
        return R(r.id, r.strength === "preferred" ? "verify" : "not_satisfied", `${r.label} is not in your list of certifications.`);
      }
      case "registration": {
        if (r.strength === "preferred") return REG_MATCH[r.label]?.(p) ? R(r.id, "potentially", "This is an optional benefit in the tender. You indicated you may qualify. Check the exact conditions.") : R(r.id, "verify", "Optional benefit or preference in this tender. Not needed to bid.");
        if (r.label === "Legal entity registration") {
          if (!p.businessType) return R(r.id, "verify", "Business type not entered.");
          if (/companies act/i.test(r.text) && !/private|public|limited|ltd|company|pvt|llp/i.test(p.businessType)) return R(r.id, "not_satisfied", `The tender asks for registration under the Companies Act; you entered "${p.businessType}".`, p.businessType);
          return R(r.id, "potentially", `You entered "${p.businessType}". Keep the registration certificate ready.`, p.businessType);
        }
        const m = REG_MATCH[r.label]?.(p);
        if (m === null || m === undefined) return R(r.id, "verify", "No registrations entered.");
        return m ? R(r.id, "satisfied", "You listed this registration. Keep a valid copy ready.") : R(r.id, "not_satisfied", `${r.label} is not in your list of registrations.`);
      }
      case "declaration":
        if (p.notBlacklisted === undefined) return R(r.id, "verify", "You have not said whether the firm has ever been blacklisted or debarred.");
        return p.notBlacklisted ? R(r.id, "potentially", "You stated the firm has not been blacklisted. The tender needs a signed declaration or affidavit.") : R(r.id, "not_satisfied", "You stated the firm has been blacklisted or debarred.");
      default:
        return R(r.id, "verify", "This condition cannot be checked from company-level details. Confirm it against your team and records.");
    }
  });
}

export const eligibilityCounts = (rs: EligibilityResult[]) => ({ satisfied: rs.filter((r) => r.status === "satisfied").length, potentially: rs.filter((r) => r.status === "potentially").length, not_satisfied: rs.filter((r) => r.status === "not_satisfied").length, verify: rs.filter((r) => r.status === "verify").length });
export const ELIGIBILITY_LABELS: Record<EligibilityStatus, string> = { satisfied: "Appears satisfied", potentially: "Potentially satisfied", not_satisfied: "Not satisfied", verify: "Needs verification" };
export const ELIGIBILITY_NOTICE = "This is an indicative comparison of your own entries with the clauses extracted from the tender. It is not an official eligibility decision. Only the tendering authority can decide who is eligible, and your entries have not been verified.";
