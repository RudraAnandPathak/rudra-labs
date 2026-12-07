import type { Bill, Finding, VerificationResult } from "./schema";
import { formatMoney } from "./money";
import { longDate } from "./dates";

export interface ComplaintInput {
  bill: Bill;
  verification: VerificationResult;
  includeIds?: string[]; // findings the user chose to raise; defaults to every flagged one
  providerName?: string;
  complainant: { name?: string; address?: string; contact?: string };
  requestedAction?: string;
  date?: string;
}

export interface Complaint {
  subject: string;
  body: string;
  included: Finding[];
  empty: boolean;
}

const RAISED = new Set(["verified_discrepancy", "potential_anomaly", "unverified_tariff_discrepancy"]);

/**
 * Builds a request for review from checks the user selects. The wording asks the provider to explain or
 * correct, and never states that the provider overcharged. Nothing is sent: the user edits and submits it.
 */
export function buildComplaint(i: ComplaintInput): Complaint {
  const chosen = i.includeIds ? i.verification.findings.filter((f) => i.includeIds!.includes(f.id)) : i.verification.findings.filter((f) => RAISED.has(f.status));
  const b = i.bill;
  const provider = i.providerName || b.provider || "the billing department";
  const period = b.periodStart && b.periodEnd ? `${longDate(b.periodStart)} to ${longDate(b.periodEnd)}` : b.periodEnd ? `ending ${longDate(b.periodEnd)}` : "";
  const subject = `Request to review bill${b.accountNumber ? ` for account ${b.accountNumber}` : ""}${period ? `, period ${period}` : ""}`;

  const lines: string[] = [];
  lines.push(`To: ${provider}`, i.date ? `Date: ${longDate(i.date)}` : "Date: ", "", `Subject: ${subject}`, "", "Dear Sir or Madam,", "");
  lines.push(`I am writing about my ${b.utility} bill${b.accountNumber ? ` for account number ${b.accountNumber}` : ""}${period ? ` covering ${period}` : ""}${b.statedTotalPayable != null ? `, which shows a total payable of ${formatMoney(b.statedTotalPayable)}` : ""}.`, "");
  if (chosen.length === 0) {
    lines.push("I would like to understand how the amounts on this bill were calculated. Please send me a detailed breakup of each charge and the tariff applied.", "");
  } else {
    lines.push("While reviewing the figures printed on the bill, I noticed the following points that I could not reconcile:", "");
    chosen.forEach((f, n) => {
      lines.push(`${n + 1}. ${f.title}`);
      lines.push(`   ${f.message}`);
      if (f.steps.length) lines.push(...f.steps.map((s) => `   - ${s}`));
      lines.push("");
    });
    if (chosen.some((f) => f.status === "unverified_tariff_discrepancy")) lines.push("I have not been able to confirm the tariff that applies to my connection, so please state the tariff order and effective date used for this bill.", "");
  }
  lines.push(i.requestedAction?.trim() || "I request that you review these points, explain how the amounts were arrived at, and, if you find an error, issue a corrected bill. Please reply in writing.", "");
  lines.push("I am keeping a copy of the bill and will pay any amount that is confirmed as correct.", "", "Yours faithfully,", i.complainant.name || "", i.complainant.address || "", i.complainant.contact || "");
  return { subject, body: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n", included: chosen, empty: chosen.length === 0 };
}
