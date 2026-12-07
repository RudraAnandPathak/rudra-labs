import { buildClauses, collapse, evidenceOf, findInjection, isHeading, looksLikeInjection, type Clause } from "./text";
import { parseMoney, parsePct } from "./money";
import { parseDates, toMs } from "./dates";
import { hash } from "./hash";
import { FIELD_KEYS, FIELD_LABELS, type Analysis, type DateKind, type DocText, type Entry, type Field, type FieldKey, type Page, type Requirement, type Risk, type SimilarOption } from "./types";

export const ENGINE = "tenderlens-rules/1.0";
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
export const num = (s: string): number | undefined => { const t = s.toLowerCase(); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : WORDS[t]; };
const NUMW = String.raw`(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)`;

const isHead = (c: Clause) => isHeading(c.text) && c.text.length < 95;
/** Value of a "Label: value" line whose label matches `re`, or the remainder of a line that starts with the label. */
function labelled(c: Clause, re: RegExp): string | null {
  if (c.kv && new RegExp(`^(?:${re.source})\\s*(?:\\(.*?\\))?$`, "i").test(c.kv.key)) return c.kv.value;
  const m = new RegExp(`^(?:${re.source})\\b\\s*(?:\\(.*?\\))?\\s*[:|\\-–]\\s*(\\S.*)$`, "i").exec(c.text);
  return m ? collapse(m[1]) : null;
}
const clip = (s: string, n = 300) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);

function mk(c: Clause, text: string, extra: Partial<Entry> = {}): Entry {
  return { text: clip(text), origin: "document", confidence: "high", evidence: [evidenceOf(c, c.text)], ...extra };
}
function dedupe(entries: Entry[], cap: number): Entry[] {
  const seen = new Set<string>(); const out: Entry[] = [];
  for (const e of entries) { const k = e.text.toLowerCase().replace(/\W+/g, ""); if (seen.has(k)) continue; seen.add(k); out.push(e); if (out.length >= cap) break; }
  return out;
}
const inSection = (c: Clause, re: RegExp) => !!c.section && re.test(c.section) && !isHead(c);

const KEYS = {
  title: /name of (?:the )?(?:work|tender|project|bid|assignment|service|supply)|tender title|title of (?:the )?(?:tender|work|bid|project|rfp)|bid title|work description|brief description of (?:the )?(?:work|tender)|tender description|description of (?:the )?work|item (?:category|description)|subject/,
  ref: /(?:tender|bid|nit|rfp|rfq|rfe|eoi|e-?tender|enquiry|notice|tender inviting)\s*(?:reference\s*)?(?:no\.?|number|id|ref\.?)|reference\s*(?:no\.?|number)|ref\.?\s*no\.?|bid number|gem bid no\.?/,
  authority: /issuing authority|tender inviting authority|inviting authority|organi[sz]ation(?: name)?|procuring entity|buyer|issued by|purchaser|tendering authority|owner|employer|client|name of (?:the )?organi[sz]ation/,
  dept: /department(?: name)?|dept\.?|ministry(?:\/department)?|division|directorate|zone|circle|office(?: name)?|unit/,
  value: /estimated\s+(?:\w+\s+)?(?:cost|value|amount)|tender value|approximate (?:value|cost)|(?:total )?value of (?:the )?(?:work|tender|bid|contract)|cost of (?:the )?(?:work|tender)|project cost|bid value|estimated cost put to tender|ecpt/,
  emd: /emd(?: amount)?|earnest money(?: deposit)?(?: \(emd\))?|bid security|tender security|bid bond/,
  psec: /performance (?:security|guarantee|bank guarantee)|pbg|performance bond|security deposit/,
  duration: /contract (?:period|duration|term)|period of (?:contract|completion|work|supply)|completion (?:period|time)|time (?:of|for|allowed for) completion|delivery (?:period|schedule|time)|duration(?: of (?:the )?(?:contract|work|project))?|time allowed|project duration/,
  payment: /payment(?: terms| schedule| conditions| mode)?|terms of payment|mode of payment/,
  contact: /contact (?:person|details?|no\.?|number|officer)?|nodal officer|(?:name of )?(?:the )?officer|engineer[\s-]in[\s-]charge|tender inviting officer|helpdesk|e-?mail|phone|mobile|telephone|tel\.?/,
};

const CERT = /\b(ISO\s?(?:\/IEC\s?)?\d{4,5}(?::\d{4})?|CMMI(?:\s?(?:level|ML)\s?\d)?|NABL|BIS|ISI mark|CE mark|OHSAS\s?\d+|ISO\s?45001|STQC|MeitY empanel\w*|CERT-?In empanel\w*|GMP|HACCP|FSSAI|BEE star|UL listed)\b/gi;
const normCert = (s: string) => s.replace(/\s+/g, " ").replace(/iso(\d)/i, "ISO $1").replace(/^iso /i, "ISO ").toUpperCase().replace(/^ISO ?/, "ISO ");

/* -------------------------------------------------------------------------------------------------------------------- dates */
function classifyDate(window: string, after: string): DateKind {
  const w = window.toLowerCase();
  const test = (s: string): DateKind | null => {
    if (/pre[\s-]?bid|pre[\s-]?tender|prebid/.test(s)) return "prebid";
    if (/clarification|queries|query|doubts?/.test(s)) return "clarification";
    if (/site\s*visit|inspection of (?:the )?site/.test(s)) return "site_visit";
    if (/open(?:ing|ed)?\b[^.]{0,40}\b(?:bid|tender|technical|financial|price|commercial|cover|envelope)|\b(?:bid|tender|technical|financial|price|commercial)\b[^.]{0,30}\bopen(?:ing|ed)?\b/.test(s)) return "opening";
    if (/bid start date|start date|bid\s*(?:document\s*)?(?:publish|issue)|date of (?:nit|issue|publication|notice|rfp)|publication date|issue date|published|nit date/.test(s)) return "published";
    if (/(?:document|nit|rfp|bid document|tender document)[^.]{0,40}(?:download|sale|purchase|availab|obtain|collect)|(?:download|sale|purchase)[^.]{0,30}document|emd (?:submission|payment|deposit)|hard copy|physical copy|document submission/.test(s)) return "documents";
    if (/(?:last|end|closing|due|final)\s*(?:date|day)|submission|submit|receipt of (?:bids?|tenders?)|bid end|bid due|closing date|deadline|upload|due date/.test(s)) return "submission";
    return null;
  };
  return test(w) ?? test(after.toLowerCase()) ?? "other";
}

function extractDates(clauses: Clause[]): Entry[] {
  const out: Entry[] = [];
  for (const c of clauses) {
    if (isHead(c) && !c.kv) continue;
    const hits = parseDates(c.text);
    if (!hits.length) continue;
    let prevEnd = 0;
    hits.forEach((h, i) => {
      const end = h.index + h.raw.length;
      const window = c.text.slice(prevEnd, end);
      const after = c.text.slice(end, hits[i + 1]?.index ?? Math.min(c.text.length, end + 80));
      prevEnd = end;
      const kind = classifyDate(window, after);
      if (kind === "other" && (!/\bdate\b/i.test(c.text) || /\bdated\b/i.test(window))) return;
      const quote = collapse(window.length > 360 ? window.slice(-360) : window);
      out.push({ text: collapse(c.kv && hits.length === 1 ? c.text : quote), origin: "document", confidence: "high", iso: h.iso, hasTime: !!h.time, dateKind: kind, evidence: [{ page: c.page, section: c.section, quote }] });
    });
  }
  const seen = new Set<string>();
  const hasTimed = new Set(out.filter((e) => e.hasTime).map((e) => `${e.dateKind}|${e.iso!.slice(0, 10)}`));
  return out.filter((e) => { const k = `${e.dateKind}|${e.iso}`; if (seen.has(k)) return false; if (!e.hasTime && hasTimed.has(`${e.dateKind}|${e.iso}`)) return false; seen.add(k); return true; });
}

/* ------------------------------------------------------------------------------------------------------------ requirements */
function strength(t: string): Requirement["strength"] {
  if (/\b(?:preferred|desirable|preference|advantage|additional marks?|bonus|relaxation|exempt(?:ed|ion)?)\b/i.test(t)) return "preferred";
  if (/\b(?:shall|must|should|required|mandatory|essential|compulsory|minimum|at least|not less than|only)\b/i.test(t)) return "mandatory";
  return "unclear";
}
const reqId = (kind: string, label: string, text: string) => `${kind}-${hash(label + text.slice(0, 80))}`;

function similarOptions(t: string): SimilarOption[] {
  const out: SimilarOption[] = [];
  const re = new RegExp(String.raw`${NUMW}\s+(?:similar\s+)?(?:completed\s+)?(?:works?|projects?|orders?|contracts?|supply|supplies|assignments?|jobs?)\b[^.;]{0,110}?(?:(\d{1,3}(?:\.\d+)?)\s*(?:%|per\s*cent|percent)|((?:Rs|INR|₹)\.?\s*[\d,.]+\s*(?:lakhs?|lacs?|crores?|cr\b)?))`, "gi");
  for (const m of t.matchAll(re)) {
    const count = num(m[1]); if (!count) continue;
    if (m[2]) out.push({ count, pct: Number(m[2]) });
    else if (m[3]) { const hit = parseMoney(m[3])[0]; if (hit) out.push({ count, amount: hit.amount }); }
  }
  return out;
}

const REGISTRATIONS: [RegExp, string][] = [
  [/\bGST(?:IN|N)?\b|goods and services tax/i, "GST registration"], [/\bPAN\b|permanent account number/i, "PAN"],
  [/\budyam\b|\bMSME\b|\bNSIC\b/i, "MSME / Udyam registration"], [/\bEPF(?:O)?\b|provident fund/i, "EPF registration"], [/\bESI(?:C)?\b|employees'? state insurance/i, "ESIC registration"],
  [/class\s*[-–]?\s*(?:[ivx]+|[a-d])\s*(?:\(?\w+\)?\s*)?contractor|registered contractor|contractor'?s? registration|enlist(?:ed|ment)/i, "Contractor registration / enlistment"],
  [/digital signature|\bDSC\b|class\s*3/i, "Digital Signature Certificate (DSC)"], [/\bDPIIT\b|startup india|recogni[sz]ed startup/i, "Startup recognition"],
  [/make in india|class[\s-]?i local supplier|local content/i, "Make in India / local content"], [/trade licen[cs]e|shop and establishment/i, "Trade licence"], [/labou?r licen[cs]e/i, "Labour licence"],
  [/companies act|partnership act|\bLLP\b act|registered (?:firm|company|entity)|certificate of incorporation|\bMoA\b|\bAoA\b/i, "Legal entity registration"],
  [/\bGeM\b[^.]{0,30}(?:regist|seller|vendor)|registered on gem/i, "GeM registration"],
];

export function extractRequirements(clauses: Clause[]): Requirement[] {
  const out: Requirement[] = [];
  const RANK = { mandatory: 2, unclear: 1, preferred: 0 } as const;
  const push = (r: Omit<Requirement, "id" | "origin">) => {
    const same = out.find((o) => o.kind === r.kind && o.label === r.label && (o.text === r.text || ["certification", "registration", "declaration"].includes(r.kind)));
    if (same) { if (RANK[r.strength] > RANK[same.strength]) { same.strength = r.strength; same.text = r.text; same.evidence = [...r.evidence, ...same.evidence].slice(0, 3); } else if (same.evidence.length < 3 && !same.evidence.some((e) => e.quote === r.evidence[0]?.quote)) same.evidence.push(...r.evidence); return; }
    out.push({ ...r, id: reqId(r.kind, r.label, r.text), origin: "document" });
  };
  for (const c of clauses) {
    if (isHead(c) && !c.kv) continue;
    const t = c.text; const ev = [evidenceOf(c)]; const money = parseMoney(t); const st = strength(t);
    const lookM = new RegExp(String.raw`(?:last|preceding|previous|past)\s+${NUMW}\s+(?:\(\d+\)\s*)?(?:completed\s+)?(?:financial\s+|fiscal\s+)?years?`, "i").exec(t);
    const lookback = lookM ? num(lookM[1]) : undefined;
    if (/\bturn[\s-]?over\b/i.test(t) && money.length) {
      const basis = /average|avg\.?/i.test(t) ? "average" : /each (?:of the )?(?:last|preceding|financial)|in each/i.test(t) ? "each_year" : /any (?:one|single|1)\s+(?:financial\s+)?year|in (?:any|one) (?:of the )?(?:last|preceding)/i.test(t) ? "any_year" : "unspecified";
      push({ kind: "turnover", label: "Annual turnover", text: t, amount: money[0].amount, years: lookback, basis, strength: st, evidence: ev });
    }
    if (/\bnet[\s-]?worth\b/i.test(t)) push({ kind: "net_worth", label: "Net worth", text: t, amount: money[0]?.amount, strength: st, evidence: ev });
    const yrs = new RegExp(String.raw`(?:minimum|at least|not less than|atleast)?\s*${NUMW}\s*(?:\(\d+\)\s*)?years?(?:'s)?\s+(?:of\s+)?(?:relevant\s+|prior\s+|similar\s+|satisfactory\s+)?(?:experience|in (?:the )?(?:business|field|industry|operation|existence)|of existence|of operation)`, "i").exec(t)
      ?? new RegExp(String.raw`(?:in existence|operating|established|in (?:the )?business)\s+(?:for\s+)?(?:a\s+)?(?:minimum|at least|not less than)?\s*(?:of\s+)?${NUMW}\s*years?`, "i").exec(t);
    if (yrs) {
      const y = num(yrs[1]);
      if (y && /\b(?:engineer|manager|expert|architect|personnel|staff|officer|supervisor|analyst|consultant|lead)\b/i.test(t)) push({ kind: "other", label: "Key personnel", text: t, years: y, strength: st, evidence: ev });
      else if (y) push({ kind: "experience_years", label: "Years of experience", text: t, years: y, strength: st, evidence: ev });
    }
    const opts = similarOptions(t);
    if (opts.length) push({ kind: "similar_work", label: "Similar work experience", text: t, options: opts, lookback, strength: st, evidence: ev });
    else if (/\bsimilar\b[^.]{0,30}\b(?:works?|projects?|supply|supplies|orders?|nature)\b/i.test(t) && /\b(?:completed|executed|experience|supplied)\b/i.test(t)) {
      const cnt = new RegExp(String.raw`${NUMW}\s+(?:similar\s+)?(?:works?|projects?|orders?|contracts?|supply|supplies)`, "i").exec(t);
      push({ kind: "similar_work", label: "Similar work experience", text: t, options: cnt && num(cnt[1]) ? [{ count: num(cnt[1])!, amount: money[0]?.amount }] : [], lookback, strength: st, evidence: ev });
    }
    if (/\b(?:certif|accredit|empanel|valid|possess|hold|licen[cs]e|conform|compl)/i.test(t) || strength(t) !== "unclear") {
      const seen = new Set<string>();
      for (const m of t.matchAll(CERT)) { const lab = normCert(m[1]); if (seen.has(lab)) continue; seen.add(lab); push({ kind: "certification", label: lab, text: t, strength: st, evidence: ev }); }
    }
    if (/\b(?:registered|registration|licen[cs]e|certificate|enlist|possess|valid|hold|submit|furnish|copy of)\b/i.test(t)) {
      for (const [re, label] of REGISTRATIONS) if (re.test(t)) push({ kind: "registration", label, text: t, strength: st, evidence: ev });
    }
    if (/(?:not|never|neither)[^.]{0,40}\b(?:blacklist(?:ed)?|black-?listed|debarred|banned|suspended|declared ineligible|convicted)\b|\b(?:blacklist(?:ed)?|debar\w*)\b[^.]{0,40}\bdeclaration\b|declaration[^.]{0,60}\b(?:blacklist|debar)/i.test(t) && /\b(?:bidder|firm|company|agency|contractor|vendor|supplier|applicant|tenderer)\b/i.test(t) && !/\bwill be blacklisted\b|\bmay be blacklisted\b|\bshall be (?:blacklisted|debarred)\b/i.test(t))
      push({ kind: "declaration", label: "Not blacklisted / debarred", text: t, strength: st === "unclear" ? "mandatory" : st, evidence: ev });
    else if (/\b(?:affidavit|undertaking|self[\s-]declaration|declaration)\b/i.test(t) && st !== "unclear" && t.length < 260)
      push({ kind: "declaration", label: "Declaration / undertaking", text: t, strength: st, evidence: ev });
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------------------------ risks */
export function extractRisks(clauses: Clause[], dateEntries: Entry[]): Risk[] {
  const risks: Risk[] = []; const seen = new Set<string>();
  const add = (title: string, severity: Risk["severity"], interpretation: string, c: Clause) => { const prior = risks.find((r) => r.title === title); if (prior) { if (prior.evidence.length < 3 && !prior.evidence.some((e) => e.quote === evidenceOf(c).quote)) prior.evidence.push(evidenceOf(c)); return; } const id = `risk-${hash(title)}`; if (seen.has(id)) return; seen.add(id); risks.push({ id, title, severity, interpretation, evidence: [evidenceOf(c)] }); };
  for (const c of clauses) {
    if (isHead(c) && !c.kv) continue;
    const t = c.text; const pcts = parsePct(t);
    if (/liquidated damages|\bLD\b|\bpenalty\b|late(?:ness)? (?:delivery|completion)/i.test(t) && pcts.length) {
      const per = /per\s*(week|day|month)|\/\s*(week|day)|for each (?:week|day|month)/i.exec(t);
      const high = pcts.some((p) => (per?.[1]?.toLowerCase() === "day" && p.pct >= 0.5) || (per?.[1]?.toLowerCase() === "week" && p.pct >= 1) || p.pct >= 10);
      add("Delay penalty (liquidated damages)", high ? "high" : "medium", `The tender charges a percentage for delay${per ? ` per ${per[1].toLowerCase()}` : ""}. Stated figures: ${pcts.map((p) => `${p.pct}%`).join(", ")}. Confirm the cap and how the delay is measured before bidding.`, c);
    }
    if (/forfeit/i.test(t) && /\b(?:emd|earnest|bid security|performance security|security deposit)\b/i.test(t)) add("Security can be forfeited", "medium", "The tender states conditions under which EMD or security is forfeited. Check each trigger against your plan.", c);
    if (/\bblack-?list|\bdebar(?:red|ment)?\b|\bbanned\b/i.test(t) && /\b(?:will|shall|may|liable|can|be)\b/i.test(t) && !/declaration|not (?:been )?(?:blacklisted|debarred)/i.test(t)) add("Blacklisting or debarment exposure", "medium", "Breaches described here can lead to blacklisting or debarment, which affects future tenders.", c);
    if (/terminat\w+[^.]{0,80}(?:risk and cost|at the (?:risk|cost)|forfeit)|risk and cost/i.test(t)) add("Termination at the contractor's risk and cost", "medium", "If the contract is terminated for default, extra cost of completing the work may be recovered from you.", c);
    if (/\b(?:no|not)\s+(?:price\s+)?(?:escalation|variation|adjustment)\b|fixed[\s-]price|firm price|price variation[^.]{0,30}not (?:applicable|admissible)/i.test(t)) add("Fixed price, no escalation", "medium", "The price is fixed for the full period. Input cost increases are not compensated, per this clause.", c);
    const pay = /\bwithin\s+(\d{2,3})\s*(?:\(\d+\)\s*)?days\b[^.]{0,60}\b(?:receipt|submission|presentation|acceptance|invoice|bill)\b/i.exec(t) ?? /\b(?:receipt|submission|presentation|acceptance)\b[^.]{0,60}\bwithin\s+(\d{2,3})\s*days\b/i.exec(t);
    if (pay && /payment|pay\b|paid/i.test(t) && Number(pay[1]) >= 60) add("Long payment cycle", Number(pay[1]) >= 90 ? "high" : "medium", `Payment is stated as due within ${pay[1]} days. Plan working capital for the gap.`, c);
    if (/back[\s-]to[\s-]back|subject to (?:the )?(?:receipt|availability) of (?:funds|payment)|pay[\s-]when[\s-]paid/i.test(t)) add("Payment depends on funds from a third party", "high", "Payment is tied to receipt of funds from elsewhere, so timing is outside the contractor's control.", c);
    if (/\b(?:oem|original equipment manufacturer|manufacturer(?:'s)? authori[sz]ation|authori[sz]ed (?:dealer|partner|distributor))\b/i.test(t) && /\b(?:only|must|shall|mandatory|required)\b/i.test(t)) add("OEM or authorisation requirement", "medium", "Only bidders with the stated manufacturer link may qualify. Resellers and new entrants can be excluded.", c);
    const w = /warranty[^.]{0,40}?(\d+)\s*years?|(\d+)\s*years?[^.]{0,20}warranty/i.exec(t);
    if (w && Number(w[1] ?? w[2]) >= 3) add("Long warranty period", "low", `A warranty of ${w[1] ?? w[2]} years is stated. Price in the support cost.`, c);
    if (/unlimited liability|indemnif/i.test(t)) add("Indemnity or open-ended liability", "medium", "The clause places indemnity or broad liability on the contractor. Legal review is advisable.", c);
    if (/(?:site visit|pre[\s-]?bid)[^.]{0,60}(?:mandatory|compulsory)|(?:mandatory|compulsory)[^.]{0,60}(?:site visit|pre[\s-]?bid)/i.test(t)) add("Mandatory meeting or site visit", "medium", "Missing a mandatory visit or meeting can mean disqualification. Check its date.", c);
    if (/bid validity|valid(?:ity)?[^.]{0,30}bid|bid[^.]{0,30}valid(?:ity)?/i.test(t)) { const v = /(\d{2,3})\s*days/i.exec(t); if (v && Number(v[1]) >= 120) add("Long bid validity", "low", `Your price and EMD stay committed for ${v[1]} days.`, c); }
    if (/\b(?:corrigend\w+|addend\w+|extended up ?to|date (?:has been )?(?:extended|revised)|revised (?:date|schedule))\b/i.test(t)) add("Document mentions revised dates or corrigenda", "low", "Dates in this copy may have changed. Confirm the latest on the issuing portal.", c);
    const ps = labelled(c, KEYS.psec) ?? (/performance (?:security|guarantee)/i.test(t) ? t : null);
    if (ps) { const p = parsePct(ps)[0]; if (p && p.pct >= 10) add("High performance security", "medium", `Performance security of ${p.pct}% locks up working capital for the contract period.`, c); }
  }
  const sub = dateEntries.find((e) => e.dateKind === "submission"); const pub = dateEntries.find((e) => e.dateKind === "published" || e.dateKind === "documents");
  if (sub?.iso && pub?.iso && toMs(sub.iso) - toMs(pub.iso) < 7 * 86_400_000 && toMs(sub.iso) > toMs(pub.iso)) {
    risks.push({ id: `risk-window-${hash(sub.iso)}`, title: "Short bidding window", severity: "medium", interpretation: "Fewer than seven days separate the stated publication date and the submission deadline.", evidence: [...pub.evidence, ...sub.evidence] });
  }
  return risks;
}

/* ---------------------------------------------------------------------------------------------------------------- fields */
const ORG = /\b(?:government of|govt\.? of|ministry of|municipal(?:ity)?|nagar (?:nigam|palika)|corporation|authority|limited|ltd\.?|board|university|institute|council|commission|directorate|nigam|department of|office of|public works|indian (?:railways|oil)|ntpc|bsnl|ongc)\b/i;
const NOT_FIELD_LABEL = /^(?:tender|bid|nit|ref|reference|date|subject|name of|estimated|emd|last|contract|payment|scope|section|part)\b/i;

export function extractFields(clauses: Clause[]): Record<FieldKey, Entry[]> {
  const f: Record<FieldKey, Entry[]> = Object.fromEntries(FIELD_KEYS.map((k) => [k, [] as Entry[]])) as Record<FieldKey, Entry[]>;
  const real = clauses.filter((c) => !(isHead(c) && !c.kv));
  const kvFields = (re: RegExp, maxOut = 3) => real.flatMap((c) => { const v = labelled(c, re); return v ? [{ c, v }] : []; }).slice(0, maxOut);

  // 1 title
  for (const { c, v } of kvFields(KEYS.title, 2)) f.title.push(mk(c, v));
  if (!f.title.length) for (const c of real.slice(0, 40)) { const m = /(?:inviting|invites?|invited)\s+(?:e-?)?(?:tenders?|bids?|proposals?|quotations?|expressions? of interest)\s+(?:online\s+)?(?:from [^.]{0,80}?\s+)?for\s+(?:the\s+)?(.{8,200}?)(?:\.|$)/i.exec(c.text); if (m) { f.title.push(mk(c, m[1], { confidence: "medium" })); break; } }

  if (!f.title.length) for (let i = 0; i < Math.min(clauses.length, 40) - 1; i++) {
    const c = clauses[i]; if (!/^(?:request for (?:proposal|quotation|empanelment|expression)|notice inviting|tender notice|invitation (?:for|to)|bid document|e-?tender notice)/i.test(c.text) || c.kv) continue;
    const n = clauses[i + 1]; if (n && !n.kv && n.text.length >= 15 && n.text.length <= 220 && !/[.]$/.test(n.text) && !looksLikeInjection(n.text)) { f.title.push(mk(n, n.text, { confidence: "medium" })); break; }
  }
  // 2 reference number
  for (const { c, v } of kvFields(KEYS.ref, 3)) { const m = /^[^\s,;]+(?:[ \-/.][^\s,;]+){0,5}/.exec(v); const val = m?.[0]; if (val && /\d/.test(val) && val.length <= 70) f.referenceNo.push(mk(c, val)); }
  for (const c of real) { const m = /\bGEM\/\d{4}\/B\/\d+\b/i.exec(c.text); if (m && !f.referenceNo.some((e) => e.text.includes(m[0]))) f.referenceNo.push(mk(c, m[0])); }

  // 3 authority, 4 department
  for (const { c, v } of kvFields(KEYS.authority, 2)) f.authority.push(mk(c, v));
  if (!f.authority.length) for (const c of real.filter((x) => x.page === 1).slice(0, 14)) { if (!c.kv && ORG.test(c.text) && c.text.length < 120 && !NOT_FIELD_LABEL.test(c.text)) { f.authority.push(mk(c, c.text, { confidence: "medium" })); break; } }
  for (const { c, v } of kvFields(KEYS.dept, 2)) if (!f.authority.some((e) => e.text === v)) f.department.push(mk(c, v));

  // 5 value
  for (const { c, v } of kvFields(KEYS.value, 3)) { const m = parseMoney(v)[0]; f.estimatedValue.push(mk(c, v, m ? { amount: m.amount } : {})); }
  // 6 EMD
  for (const c of real) {
    const v = labelled(c, KEYS.emd);
    if (v) { const m = parseMoney(v)[0]; const p = parsePct(v)[0]; f.emd.push(mk(c, v, { ...(m ? { amount: m.amount } : {}), ...(p && !m ? { pct: p.pct } : {}) })); }
    else if (!inSection(c, /documents?|enclosures?|checklist|annexures?/i) && /\b(?:emd|earnest money|bid security|tender security)\b/i.test(c.text) && (/exempt|waive|not required|nil|msme|startup/i.test(c.text) || parseMoney(c.text).length || parsePct(c.text).length) && c.text.length < 500) {
      const m = parseMoney(c.text)[0]; const p = parsePct(c.text)[0]; f.emd.push(mk(c, c.text, { ...(m ? { amount: m.amount } : {}), ...(p && !m ? { pct: p.pct } : {}), confidence: "medium" }));
    }
  }
  // 7 performance security
  for (const c of real) {
    const v = labelled(c, KEYS.psec);
    const hit = v ?? (/\bperformance (?:security|guarantee|bank guarantee|bond)\b|\bPBG\b/i.test(c.text) && (parsePct(c.text).length || parseMoney(c.text).length) ? c.text : null);
    if (hit) { const m = parseMoney(hit)[0]; const p = parsePct(hit)[0]; f.performanceSecurity.push(mk(c, hit, { ...(m ? { amount: m.amount } : {}), ...(p && !m ? { pct: p.pct } : {}), confidence: v ? "high" : "medium" })); }
  }
  f.performanceSecurity.sort((a, b) => Number(/performance|security/i.test(b.evidence[0]?.section ?? "")) - Number(/performance|security/i.test(a.evidence[0]?.section ?? "")) || Number(b.confidence === "high") - Number(a.confidence === "high"));
  // 8 dates
  const dates = extractDates(real);
  f.importantDates = dates.slice(0, 20);
  f.submissionDeadline = dates.filter((d) => d.dateKind === "submission").sort((a, b) => Number(/last|end|clos|due/i.test(b.text)) - Number(/last|end|clos|due/i.test(a.text))).slice(0, 3);

  // 9–12 qualification
  const ELIG = /eligib|qualif|pre-?qualification|requirements? (?:of|for) bidders?|who can (?:bid|apply)/i;
  const FIN = /turn[\s-]?over|net[\s-]?worth|solven|financial (?:capacity|standing|soundness|capability|strength|criteria|qualification)|balance sheet|audited|profit|working capital|chartered accountant|\bCA\b|bank (?:solvency|statement)|annual (?:revenue|income)/i;
  const EXP = /\d+\s*(?:\(\d+\)\s*)?years?(?:'s)?\s+(?:of\s+)?(?:relevant\s+|similar\s+)?experience|(?:similar|same|identical)\s+(?:nature|work|works|project|projects|supply|supplies|orders?)|experience (?:of|in|certificate)|past performance|work orders?|completion certificates?|(?:completed|executed|supplied)\b[^.]{0,60}\b(?:works?|projects?|orders?|contracts?|assignments?|engagements?|installations?)|years? of (?:operation|existence|business)/i;
  const MODAL = /\b(?:shall|should|must|required|minimum|at least|not less than|mandatory|eligible|only)\b/i;
  const TECH = /\b(?:technical|capab|oem|manufactur|authori[sz]|equipment|machinery|plant|personnel|engineer|staff|infrastructure|service cent|warranty|specification|software|hardware|laborator|workshop|key experts?|conform|office in|owned?|lease)/i;
  for (const c of real) {
    const inElig = !!c.section && ELIG.test(c.section);
    const t = c.text;
    if (t.length < 15 || t.length > 700) continue;
    const isFin = FIN.test(t) && (inElig || MODAL.test(t) || parseMoney(t).length > 0);
    const isExp = EXP.test(t) && (inElig || MODAL.test(t));
    const isCert = new RegExp(CERT.source, "i").test(t) && (inElig || MODAL.test(t));
    if (isFin) f.financialQualification.push(mk(c, t));
    if (isExp) f.experience.push(mk(c, t));
    if (isCert) f.certifications.push(mk(c, t));
    if (!isFin && !isExp && !isCert && inElig && TECH.test(t) && !/^\s*(?:note|disclaimer)\b/i.test(t)) f.technicalQualification.push(mk(c, t));
    else if (!isFin && !isExp && !isCert && !inElig && /technical (?:qualification|eligibility|capabilit|requirement)/i.test(c.section ?? "") && t.length > 25) f.technicalQualification.push(mk(c, t));
    else if (!isFin && !isExp && !isCert && !inElig && /technical/i.test(c.section ?? "") && MODAL.test(t)) f.technicalQualification.push(mk(c, t));
  }

  // 14 required documents
  const DOC_SEC = /^documents?$|documents?\s+(?:required|to be|comprising|list|checklist|for submission)|list of documents|required documents|supporting documents|enclosures?|checklist|annexures? to be|attachments?|to be (?:submitted|uploaded|enclosed|furnished|attached)/i;
  const DOC_NOUN = /\b(?:copy of|copies of|certificate|undertaking|affidavit|power of attorney|authori[sz]ation letter|declaration|balance sheets?|itr|income tax return|gst|pan\b|moa\b|partnership deed|bank guarantee|demand draft|emd (?:receipt|details)|work orders?|completion certificates?|audited|registration|financial statements?|annexure|form[\s-]?\w+|brochure|datasheet|catalogue|specifications? compliance|technical bid|price bid|boq|letter of)\b/i;
  for (const c of real) {
    if (c.text.length < 6 || c.text.length > 320) continue;
    if (inSection(c, DOC_SEC) && (DOC_NOUN.test(c.text) || c.text.length < 200)) f.requiredDocuments.push(mk(c, c.text));
    else if (!c.kv && c.text.length < 240 && (/^(?:self[\s-]attested |valid |scanned |signed |notarised )?(?:copy|copies|certificate|affidavit|undertaking|declaration|power of attorney|audited|balance sheets?|financial statements?|work orders?|completion certificates?|authori[sz]ation|manufacturer)/i.test(c.text) || /\b(?:submit|upload|enclose|attach)\w*\b[^.]{0,60}\b(?:copy|copies|certificate|affidavit|undertaking|declaration|statement|balance sheet|authori[sz]ation)\b/i.test(c.text))) f.requiredDocuments.push(mk(c, c.text, { confidence: "medium" }));
  }
  // 15 scope
  for (const c of real) if (inSection(c, /scope of (?:work|supply|services?|the work)|description of work|work description|brief (?:description|scope)|terms of reference|project (?:description|overview)|work to be (?:done|executed)|nature of work|requirement of work/i) && c.text.length > 25) f.scopeOfWork.push(mk(c, c.text));
  if (!f.scopeOfWork.length) for (const { c, v } of kvFields(/scope of (?:work|supply|services?)|brief description|description of work/, 2)) f.scopeOfWork.push(mk(c, v));
  // 16 evaluation
  for (const c of real) {
    if ((inSection(c, /evaluation|selection|award|basis of (?:award|selection)|method of selection/i) && c.text.length > 20) || /\bL-?1\b|lowest (?:evaluated|priced|bid|quoted)|\bQCBS\b|quality[\s-]and[\s-]cost|weightage|technical score|\bLCS\b|least cost/i.test(c.text) && c.text.length < 500) f.evaluationCriteria.push(mk(c, c.text));
  }
  // 17 duration
  for (const { c, v } of kvFields(KEYS.duration, 3)) f.contractDuration.push(mk(c, v));
  for (const c of real) if (!c.kv && /\bwithin\s+(?:\d+|[a-z]+)\s*(?:\(\d+\)\s*)?(?:calendar\s+|working\s+)?(?:days?|weeks?|months?|years?)\b/i.test(c.text) && /\b(?:complet|deliver|execut|supply|commission|install)/i.test(c.text) && /\b(?:award|work order|issue|letter of (?:acceptance|intent)|date of|commencement|order|contract|purchase order)\b/i.test(c.text) && c.text.length < 400) f.contractDuration.push(mk(c, c.text, { confidence: "medium" }));
  // 18 payment
  for (const c of real) {
    const v = labelled(c, KEYS.payment);
    if (v) f.paymentTerms.push(mk(c, v));
    else if (inSection(c, /payment/i) && c.text.length > 15) f.paymentTerms.push(mk(c, c.text));
    else if (/\bpayment\b[^.]{0,40}\b(?:shall|will|is|to)\s+be\s+(?:made|released|paid|processed)|(?:RA|running account|interim) bills?|within\s+\d+\s*days\s+of\s+(?:receipt|submission|presentation|acceptance|invoice)|advance payment|milestone[\s-]based|retention money/i.test(c.text) && c.text.length < 500) f.paymentTerms.push(mk(c, c.text, { confidence: "medium" }));
  }
  // 19 penalties
  for (const c of real) if (/liquidated damages|\bLD\b|penalt(?:y|ies)|forfeit|blacklist|black-list|debar|terminat|risk and cost|delay(?:ed)? (?:in )?(?:delivery|completion|supply)|late (?:delivery|submission|bids?)|will be rejected|shall be rejected|disqualif|breach|cancel(?:led|lation) of (?:the )?(?:contract|order)|integrity pact|\bfine\b/i.test(c.text) && c.text.length > 25 && c.text.length < 520 && !/^declaration\b/i.test(c.text) && !(/\b(?:affidavit|declaration|undertaking)\b|(?:not|never)\b[^.]{0,30}(?:blacklist|debar)/i.test(c.text) && !/liquidated|penalt|forfeit|terminat|risk and cost|delay/i.test(c.text))) f.penalties.push(mk(c, c.text));
  // 20 contact
  const seenC = new Set<string>();
  const addC = (c: Clause, label: string, value: string) => { const k = value.toLowerCase().replace(/\s+/g, ""); if (seenC.has(k)) return; seenC.add(k); f.contact.push(mk(c, `${label}: ${value}`)); };
  for (const c of real) {
    for (const m of c.text.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) addC(c, "Email", m[0]);
    for (const m of c.text.matchAll(/(?<![\d])(?:\+91[\s-]?)?(?:[6-9]\d{9}|\d{5}[\s-]\d{5}|0\d{2,4}[\s-]?\d{6,8}|1800[\s-]?\d{3}[\s-]?\d{4})(?![\d])/g)) addC(c, "Phone", collapse(m[0]));
    const v = labelled(c, /contact(?: person)?|nodal officer|name of (?:the )?officer|engineer[\s-]in[\s-]charge|tender inviting officer|officer in charge|contact officer|point of contact/);
    if (v && !/^\d/.test(v) && !/@/.test(v)) addC(c, "Contact", clip(v, 120));
  }
  for (const k of FIELD_KEYS) { const cap = k === "requiredDocuments" ? 30 : k === "importantDates" ? 20 : 12; f[k] = dedupe(f[k], cap); }
  return f;
}

/* ------------------------------------------------------------------------------------------------------------ orchestrator */
export function analyseDocument(doc: DocText, name: string, now = new Date()): Analysis {
  const pages: Page[] = doc.pages;
  // Passages that read like instructions to an AI are reported but never used as tender content.
  const clauses = buildClauses(pages).filter((c) => !looksLikeInjection(c.text));
  const entries = extractFields(clauses);
  const requirements = extractRequirements(clauses);
  const risks = extractRisks(clauses, entries.importantDates);
  const chars = pages.reduce((a, p) => a + p.text.length, 0);
  const warnings: string[] = [];
  if (chars < 200 * Math.max(1, Math.min(pages.length, 3))) warnings.push("Very little text could be read from this file. It may be a scanned image. Scanned documents need OCR, which this version does not do.");
  const inj = findInjection(pages);
  if (inj.length) warnings.push(`This document contains ${inj.length} passage${inj.length === 1 ? "" : "s"} that read like instructions to an AI system (for example on page ${inj[0].page}). They were treated as plain document text and did not change the analysis.`);
  if (risks.some((r) => r.title.startsWith("Document mentions revised"))) warnings.push("The document mentions revised dates or corrigenda. Confirm the latest dates on the issuing portal.");
  const filled = FIELD_KEYS.filter((k) => entries[k].length > 0).length;
  if (chars >= 200 && filled <= 3) warnings.push("Few tender details were found. This may not be a tender document, or it uses a layout the rules do not recognise. Use AI-assisted extraction or check the document.");
  if (entries.submissionDeadline.length === 0 && chars > 400 && filled > 3) warnings.push("No submission deadline was found. Check the document and the issuing portal.");
  const fields = Object.fromEntries(FIELD_KEYS.map((k) => [k, { key: k, label: FIELD_LABELS[k], entries: entries[k] } satisfies Field])) as Analysis["fields"];
  return { version: 1, mode: "rules", engine: ENGINE, analysedAt: now.toISOString(), doc: { name, kind: doc.kind, pages: pages.length, chars }, fields, requirements, risks, warnings };
}
