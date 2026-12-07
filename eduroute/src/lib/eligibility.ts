import type { Level, Scholarship } from "./types";

export interface EligibilityInput { nationality: string; level: "" | Level; familyIncomeUsd: number | null; }
export type EligibilityStatus = "meets_stated" | "does_not_meet" | "insufficient";
export interface CriterionResult { criterion: string; status: EligibilityStatus; detail: string; }
export interface EligibilityResult { scholarshipId: string; status: EligibilityStatus; label: string; criteria: CriterionResult[]; caution: string; }
export const ELIGIBILITY_LABEL: Record<EligibilityStatus, string> = {
  meets_stated: "Meets the criteria EduRoute can check",
  does_not_meet: "Does not meet a stated criterion",
  insufficient: "Not enough information to say",
};
export const ELIGIBILITY_CAUTION = "This checks only the structured criteria EduRoute holds. It never says you qualify: selection panels, documents and criteria on the provider's site decide.";

export function checkEligibility(s: Scholarship, input: EligibilityInput, countryName: (code: string) => string = (c) => c): EligibilityResult {
  const criteria: CriterionResult[] = [];
  // Study level
  if (input.level === "") criteria.push({ criterion: "Study level", status: "insufficient", detail: "Choose a study level to check it." });
  else if (s.levels.length === 0) criteria.push({ criterion: "Study level", status: "insufficient", detail: "The levels this scholarship covers are not recorded." });
  else if (s.levels.includes(input.level)) criteria.push({ criterion: "Study level", status: "meets_stated", detail: "The scholarship lists this study level." });
  else criteria.push({ criterion: "Study level", status: "does_not_meet", detail: `The scholarship lists ${s.levels.join(", ")}, not ${input.level}.` });
  // Nationality
  if (s.nationalityRule === "any_except") {
    if (!input.nationality) criteria.push({ criterion: "Nationality", status: "insufficient", detail: "Choose your nationality to check it." });
    else if (s.excludedNationalityCodes.includes(input.nationality)) criteria.push({ criterion: "Nationality", status: "does_not_meet", detail: `Citizens of ${countryName(input.nationality)} are excluded by the stated rule.` });
    else criteria.push({ criterion: "Nationality", status: "meets_stated", detail: `Open to citizens of any country except ${s.excludedNationalityCodes.map(countryName).join(", ")}.` });
  } else if (s.nationalityRule === "group") criteria.push({ criterion: "Nationality", status: "insufficient", detail: s.eligibleNationalities ?? "Eligibility depends on a country group that EduRoute has not listed." });
  else criteria.push({ criterion: "Nationality", status: "insufficient", detail: "Eligible nationalities are not recorded. Check the provider's page." });
  // Financial need: informational only
  if (s.needBased) criteria.push({ criterion: "Financial need", status: "insufficient", detail: input.familyIncomeUsd === null ? "Need-based. Aid depends on family income and assets, which the provider assesses." : "Need-based. The provider assesses income and assets itself; the stated income tiers are on the provider's page." });
  const status: EligibilityStatus = criteria.some((c) => c.status === "does_not_meet") ? "does_not_meet" : criteria.every((c) => c.status === "meets_stated") ? "meets_stated" : "insufficient";
  return { scholarshipId: s.id, status, label: ELIGIBILITY_LABEL[status], criteria, caution: ELIGIBILITY_CAUTION };
}
