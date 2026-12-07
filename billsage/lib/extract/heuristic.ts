/**
 * Rule-based extractor for text bills. It is deliberately conservative: it only reports what it can
 * read with a label, and everything it returns is grounded in the document text by construction.
 * It is the fallback when Gemini is not configured, and a cross-check when it is.
 */
import type { Bill, Charge, ChargeCategory, FieldProvenance, Utility } from "../schema";
import { parseAmount } from "../money";
import { parseDateLoose } from "../dates";

const NUM = "([-(]?\\s*[\\d][\\d,]*(?:\\.\\d+)?\\)?)";
const CUR = "(?:rs\\.?|inr|₹|\\s)*";

function numAfter(text: string, label: string): { value: number; line: string } | null {
  const re = new RegExp(`(?:${label})[^\\d\\n]{0,45}?${CUR}${NUM}`, "i");
  const m = text.match(re);
  if (!m) return null;
  const v = parseAmount(m[1]);
  if (v === null) return null;
  const lineStart = text.lastIndexOf("\n", m.index ?? 0) + 1;
  const lineEnd = text.indexOf("\n", (m.index ?? 0) + m[0].length);
  return { value: v, line: text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim().slice(0, 300) };
}

const DATE = "(\\d{1,2}[./\\-\\s][A-Za-z0-9]{1,9}[./\\-\\s,]+\\d{2,4}|\\d{4}-\\d{2}-\\d{2})";
function dateAfter(text: string, label: string): string | null {
  const m = text.match(new RegExp(`(?:${label})[^\\d\\n]{0,25}${DATE}`, "i"));
  return m ? parseDateLoose(m[1]) : null;
}
function periodOf(text: string): { start: string | null; end: string | null } {
  const m = text.match(new RegExp(`(?:billing\\s*period|bill\\s*period|period|reading\\s*period)[^\\d\\n]{0,20}${DATE}\\s*(?:to|-|–|till|until)\\s*${DATE}`, "i"));
  if (!m) return { start: null, end: null };
  const a = parseDateLoose(m[1]);
  const b = parseDateLoose(m[2]);
  return { start: a, end: b };
}

function strAfter(text: string, label: string, max = 80): string | null {
  const m = text.match(new RegExp(`(?:${label})\\s*[:\\-]?\\s*([^\\n]{2,${max}})`, "i"));
  return m ? m[1].trim().replace(/\s{2,}.*$/, "") || null : null;
}

export function classify(label: string): ChargeCategory {
  const l = label.toLowerCase();
  if (/(previous|prev\.?|arrear|outstanding|balance\s*b\/?f|brought\s*forward|unpaid)/.test(l)) return "previous_dues";
  if (/(late|delay|surcharge\s*for\s*late|dps)/.test(l)) return "late_fee";
  if (/(subsid|rebate|discount|concession|waiver|credit)/.test(l)) return "subsidy";
  if (/(duty)/.test(l)) return "duty";
  if (/(\btax\b|gst|cess|vat)/.test(l)) return "tax";
  if (/(fixed|demand|meter\s*(rent|charge)|service\s*charge|connection|sewer|sewage)/.test(l)) return "fixed";
  if (/(energy|consumption|usage|unit|slab|water\s*charge|gas\s*charge|supply|fuel|fppca|ppac|power\s*purchase)/.test(l)) return "energy";
  if (/(adjust|round|correction)/.test(l)) return "adjustment";
  return "other";
}

const SKIP_LINE = /(total|payable|net\s*amount|amount\s*due|due\s*date|reading|units?\s*(consumed|billed)|consumption\s*:|kwh\s*:|account|consumer|meter\s*no|bill\s*(no|date|number)|period|phone|mobile|pin\s*code|sanctioned|tariff\s*category)/i;

let counter = 0;
const cid = () => `h${Date.now().toString(36)}${(counter++).toString(36)}`;

export function heuristicExtract(text: string, hint?: Utility): { bill: Omit<Bill, "id">; found: string[] } {
  const prov: Record<string, FieldProvenance> = {};
  const found: string[] = [];
  const mark = (field: string, evidence: string | null) => {
    prov[field] = { source: "heuristic", confidence: 0.6, evidence: evidence?.slice(0, 300) ?? null, groundedInText: true };
    found.push(field);
  };

  const lower = text.toLowerCase();
  const utility: Utility = hint ?? (/(kwh|electric|discom|power|energy charge)/.test(lower) ? "electricity" : /(water|kl\b|kilolit|jal|sewer)/.test(lower) ? "water" : /(gas|scm|png|cng|lpg)/.test(lower) ? "gas" : "electricity");

  const num = (field: string, label: string) => {
    const r = numAfter(text, label);
    if (r) mark(field, r.line);
    return r?.value ?? null;
  };
  const { start, end } = periodOf(text);
  if (start) mark("periodStart", null);
  if (end) mark("periodEnd", null);
  const issueDate = dateAfter(text, "bill\\s*date|date\\s*of\\s*issue|issue\\s*date|invoice\\s*date");
  if (issueDate) mark("issueDate", null);
  const dueDate = dateAfter(text, "due\\s*date|pay\\s*by|last\\s*date");
  if (dueDate) mark("dueDate", null);

  const account = strAfter(text, "consumer\\s*(?:no|number|id)\\.?|account\\s*(?:no|number|id)\\.?|k\\s*number|ca\\s*number|service\\s*connection\\s*no\\.?", 40);
  if (account) mark("accountNumber", account);

  const unitsConsumed = num("unitsConsumed", "units?\\s*consumed|total\\s*units|units?\\s*billed|consumption(?:\\s*\\(?(?:kwh|units|kl)\\)?)?|net\\s*units");
  const previousReading = num("previousReading", "previous\\s*reading|prev\\.?\\s*reading|opening\\s*reading|last\\s*reading");
  const currentReading = num("currentReading", "current\\s*reading|present\\s*reading|closing\\s*reading|new\\s*reading");
  const multiplier = num("multiplier", "multiplying\\s*factor|\\bmf\\b|multiplier");
  const sanctionedLoadKw = num("sanctionedLoadKw", "sanctioned\\s*load|connected\\s*load|contract\\s*demand");
  const statedCurrentCharges = num("statedCurrentCharges", "total\\s*current\\s*(?:bill|charges)|current\\s*(?:bill|charges)\\s*(?:amount)?|current\\s*month\\s*(?:bill|charges)|bill\\s*amount");
  const statedTotalPayable = num("statedTotalPayable", "total\\s*(?:amount\\s*)?payable|net\\s*(?:amount\\s*)?payable|amount\\s*payable|total\\s*amount\\s*due|net\\s*payable|payable\\s*amount");
  const previousBillAmount = num("previousBillAmount", "previous\\s*(?:bill|balance|dues|arrears)|arrears|outstanding\\s*(?:amount|dues)?");

  const charges: Charge[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.length < 4 || line.length > 200) continue;
    const m = line.match(/^(.*?[A-Za-z].*?)[\s.:\-–|]+(?:rs\.?|inr|₹)?\s*([-(]?\s*\d[\d,]*\.\d{1,2}\)?(?:\s*(?:CR|DR|Cr|Dr))?)\s*$/);
    if (!m) continue;
    const label = m[1].replace(/\s{2,}/g, " ").trim();
    const amount = parseAmount(m[2]);
    if (amount === null || label.length < 3) continue;
    const isPrev = /(previous|arrear|outstanding)/i.test(label);
    if (SKIP_LINE.test(label) && !isPrev) continue;
    const qr = label.match(/([\d.]+)\s*(?:units?|kwh|kl|scm)?\s*[x×@*]\s*(?:rs\.?|₹)?\s*([\d.]+)/i) ?? line.match(/([\d.]+)\s*(?:units?|kwh|kl|scm)\s*[x×@*]\s*(?:rs\.?|₹)?\s*([\d.]+)/i);
    const pct = label.match(/(\d+(?:\.\d+)?)\s*%/);
    const category = classify(label);
    charges.push({
      id: cid(),
      label: label.slice(0, 120),
      category,
      amount,
      quantity: qr ? Number(qr[1]) : null,
      rate: qr ? Number(qr[2]) : pct ? Number(pct[1]) : null,
      rateUnit: qr ? "per_unit" : pct ? "%" : null,
      evidence: line.slice(0, 300),
    });
  }
  if (charges.length) found.push("charges");

  const bill: Omit<Bill, "id"> = {
    utility,
    currency: "INR",
    consumerName: null,
    accountNumber: account,
    provider: null,
    state: null,
    consumerCategory: null,
    sanctionedLoadKw,
    periodStart: start,
    periodEnd: end,
    issueDate,
    dueDate,
    previousReading,
    currentReading,
    multiplier,
    meterDigits: null,
    unitsConsumed,
    previousBillAmount,
    statedCurrentCharges,
    statedTotalPayable,
    charges: charges.slice(0, 80),
    provenance: prov,
    notes: null,
    createdAt: null,
  };
  return { bill, found };
}
