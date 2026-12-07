import type { Source } from "./types";
import { daysBetween, todayIso } from "./format";

export type DisplayStatus = "Verified" | "Partially verified" | "Unverified" | "Outdated" | "Reference only";
/** An official source is not automatically verified. Status comes from the record, and a record older than 365 days shows as outdated. */
export function displayStatus(s: Pick<Source, "verificationStatus" | "verifiedOn">, today: string = todayIso()): DisplayStatus {
  if (daysBetween(s.verifiedOn, today) > 365 && s.verificationStatus !== "reference_only") return "Outdated";
  switch (s.verificationStatus) {
    case "verified": return "Verified";
    case "partially_verified": return "Partially verified";
    case "reference_only": return "Reference only";
    default: return "Unverified";
  }
}
/** The date on a record is when EduRoute last read the page. Only "Verified" means the statement was checked in full. */
export const dateLabel = (s: Pick<Source, "verificationStatus">) => (s.verificationStatus === "verified" ? "verified" : "read");
