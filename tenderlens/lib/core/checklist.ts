import { formatCompact } from "./money";
import { formatDate } from "./dates";
import { hash } from "./hash";
import { refLabel } from "./text";
import { CHECKLIST_CATEGORIES, type Analysis, type ChecklistCategory, type ChecklistItem, type DocKind } from "./types";

const CATS: [ChecklistCategory, RegExp][] = [
  ["EMD and security", /\b(?:emd|earnest|bid security|tender (?:fee|security)|performance (?:security|guarantee)|bank guarantee|demand draft|\bdd\b|security deposit)\b/i],
  ["Financial documents", /\b(?:balance sheet|audited|profit and loss|itr|income tax|turnover|net worth|solvency|financial statement|chartered accountant|\bca\b|bank statement|financial)\b/i],
  ["Experience certificates", /\b(?:completion certificate|work order|purchase order|experience|similar|delivery certificate|performance certificate|client certificate)\b/i],
  ["Certifications", /\b(?:iso|bis|cmmi|nabl|stqc|ce mark|certified|accreditation|empanel)\w*/i],
  ["Technical documents", /\b(?:technical|datasheet|specification|compliance|brochure|catalogue|boq|methodology|work plan|manufacturer authori[sz]ation|maf|oem|plant|machinery|equipment|key personnel|cv|resume)\b/i],
  ["Submission requirements", /\b(?:signed|sign|upload|portal|dsc|digital signature|corrigend|addend|submit(?:ted)? (?:online|before)|hard copy|sealed|envelope|pre-?bid|site visit)\b/i],
  ["Company documents", /./],
];
export const categorise = (text: string): ChecklistCategory => CATS.find(([, re]) => re.test(text))![0];
const short = (s: string, n = 220) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);

/** Builds checklist items only from things the tender itself states. Nothing standard is added "just in case". */
export function generateChecklist(a: Analysis, kind?: DocKind): ChecklistItem[] {
  const out: Omit<ChecklistItem, "position">[] = [];
  const kd = kind ?? a.doc.kind;
  const add = (category: ChecklistCategory, text: string, ref?: { page: number; section?: string }) => {
    const t = short(text.replace(/\s+/g, " ").trim()); if (!t) return;
    const id = `ck-${hash(category + "|" + t.toLowerCase())}`;
    if (out.some((o) => o.id === id)) return;
    out.push({ id, category, text: t, sourceRef: ref ? refLabel({ page: ref.page, section: ref.section, quote: "" }, kd) : undefined, done: false, custom: false });
  };
  for (const e of a.fields.requiredDocuments.entries) add(categorise(e.text), e.text.replace(/^[-•\d.)\s]+/, ""), e.evidence[0]);
  const f = a.fields;
  const emd = f.emd.entries[0];
  if (emd) add("EMD and security", `Arrange the EMD: ${emd.amount ? formatCompact(emd.amount) : emd.pct ? `${emd.pct}% as stated` : "see tender"}, or the exemption evidence if you qualify`, emd.evidence[0]);
  const ps = f.performanceSecurity.entries.find((e) => e.pct || e.amount);
  if (ps) add("EMD and security", `Plan the performance security (${ps.pct ? `${ps.pct}%` : formatCompact(ps.amount!)}), due after award`, ps.evidence[0]);
  const have = (c: ChecklistCategory, re: RegExp) => out.some((o) => o.category === c && re.test(o.text));
  for (const r of a.requirements) {
    const ev = r.evidence[0];
    if (r.kind === "turnover" && !have("Financial documents", /turnover/i)) add("Financial documents", `Evidence of turnover of at least ${formatCompact(r.amount!)}${r.years ? ` (last ${r.years} years)` : ""}`, ev);
    if (r.kind === "net_worth" && !have("Financial documents", /net worth/i)) add("Financial documents", `Evidence of net worth${r.amount ? ` of at least ${formatCompact(r.amount)}` : " (positive)"}`, ev);
    if (r.kind === "similar_work" && !have("Experience certificates", /similar|completion|work order|purchase order/i)) add("Experience certificates", "Completion certificates or orders for similar work as the tender defines", ev);
    if (r.kind === "certification" && r.strength !== "preferred" && !have("Certifications", new RegExp(r.label.split(/[\s:]/)[0] + "\\s*" + (r.label.match(/\d{3,5}/)?.[0] ?? ""), "i"))) add("Certifications", `Valid ${r.label} certificate`, ev);
    if (r.kind === "registration" && r.strength !== "preferred" && !have("Company documents", new RegExp(r.label.split(/[\s/]/)[0], "i"))) add("Company documents", `${r.label}: copy of the certificate`, ev);
    if (r.kind === "declaration" && !have("Company documents", /blacklist|debar|declaration|affidavit|undertaking/i)) add("Company documents", `${r.label}: signed declaration or affidavit`, ev);
  }
  for (const e of f.importantDates.entries) {
    if (!e.iso) continue;
    if (e.dateKind === "submission") add("Submission requirements", `Submit the bid before ${formatDate(e.iso)}`, e.evidence[0]);
    if (e.dateKind === "prebid") add("Submission requirements", `Pre-bid meeting on ${formatDate(e.iso)}`, e.evidence[0]);
    if (e.dateKind === "site_visit") add("Submission requirements", `Site visit: ${short(e.text, 120)}`, e.evidence[0]);
    if (e.dateKind === "clarification") add("Submission requirements", `Send clarification questions by ${formatDate(e.iso)}`, e.evidence[0]);
  }
  const order = (c: ChecklistCategory) => CHECKLIST_CATEGORIES.indexOf(c);
  return out.sort((x, y) => order(x.category) - order(y.category)).map((x, i) => ({ ...x, position: i }));
}

/** Keeps everything the user already has (done marks, edits, custom tasks) and adds only items that are new. */
export function mergeChecklist(existing: ChecklistItem[], generated: ChecklistItem[]): ChecklistItem[] {
  const ids = new Set(existing.map((e) => e.id));
  const added = generated.filter((g) => !ids.has(g.id));
  return [...existing, ...added.map((g, i) => ({ ...g, position: existing.length + i }))];
}
export const progress = (items: ChecklistItem[]) => ({ done: items.filter((i) => i.done).length, total: items.length, pct: items.length ? Math.round((items.filter((i) => i.done).length / items.length) * 100) : 0 });
export const newCustomItem = (category: ChecklistCategory, text: string, position: number): ChecklistItem => ({ id: `cu-${hash(text)}-${Math.random().toString(36).slice(2, 7)}`, category, text: text.trim(), done: false, custom: true, position });
