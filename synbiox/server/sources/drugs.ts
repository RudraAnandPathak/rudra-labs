// Drug information: openFDA (labels, Drugs@FDA approvals, FAERS adverse-event reports).
import { ApiError, asArray, upstreamJson, type Env } from "../core";

const FDA = "https://api.fda.gov/drug";
export const FDA_SOURCE = { name: "openFDA (U.S. Food and Drug Administration)", url: "https://open.fda.gov/apis/drug/" };

function key(env: Env) {
  return env.OPENFDA_API_KEY ? `&api_key=${encodeURIComponent(env.OPENFDA_API_KEY)}` : "";
}

function fdaPhrase(s: string) {
  // openFDA phrase search: quotes around the phrase, spaces encoded as '+'.
  return `"${s.replace(/["\\]/g, "").trim().replace(/\s+/g, "+")}"`;
}

interface FdaLabel {
  id: string;
  set_id?: string;
  effective_time?: string;
  version?: string;
  indications_and_usage?: string[];
  boxed_warning?: string[];
  warnings?: string[];
  warnings_and_cautions?: string[];
  contraindications?: string[];
  adverse_reactions?: string[];
  drug_interactions?: string[];
  mechanism_of_action?: string[];
  description?: string[];
  active_ingredient?: string[];
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    route?: string[];
    product_type?: string[];
    substance_name?: string[];
    application_number?: string[];
    pharm_class_epc?: string[];
    pharm_class_moa?: string[];
    rxcui?: string[];
    unii?: string[];
  };
}

export interface DrugLabel {
  id: string;
  setId?: string;
  effectiveDate?: string;
  brandNames: string[];
  genericNames: string[];
  manufacturers: string[];
  routes: string[];
  productTypes: string[];
  substances: string[];
  applicationNumbers: string[];
  pharmClasses: string[];
  mechanismClasses: string[];
  activeIngredientText?: string;
  sections: { key: string; title: string; text: string }[];
  url: string;
}

const LABEL_SECTIONS: [keyof FdaLabel, string][] = [
  ["indications_and_usage", "Indications and usage (approved uses on this label)"],
  ["boxed_warning", "Boxed warning"],
  ["contraindications", "Contraindications"],
  ["warnings_and_cautions", "Warnings and precautions"],
  ["warnings", "Warnings"],
  ["adverse_reactions", "Adverse reactions (label)"],
  ["drug_interactions", "Drug interactions"],
  ["mechanism_of_action", "Mechanism of action"],
  ["description", "Product description"],
];

function fdaDate(d?: string) {
  return d && /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d;
}

export function normLabel(l: FdaLabel): DrugLabel {
  const o = l.openfda ?? {};
  return {
    id: l.id,
    setId: l.set_id,
    effectiveDate: fdaDate(l.effective_time),
    brandNames: asArray(o.brand_name),
    genericNames: asArray(o.generic_name),
    manufacturers: asArray(o.manufacturer_name),
    routes: asArray(o.route),
    productTypes: asArray(o.product_type),
    substances: asArray(o.substance_name),
    applicationNumbers: asArray(o.application_number),
    pharmClasses: asArray(o.pharm_class_epc),
    mechanismClasses: asArray(o.pharm_class_moa),
    activeIngredientText: asArray(l.active_ingredient).join(" ") || undefined,
    sections: LABEL_SECTIONS.flatMap(([k, title]) => {
      const v = l[k];
      const text = Array.isArray(v) ? v.join("\n\n") : "";
      return text ? [{ key: String(k), title, text: text.slice(0, 6000) }] : [];
    }),
    url: l.set_id ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${l.set_id}` : "https://open.fda.gov/apis/drug/label/",
  };
}

export async function searchDrugLabels(env: Env, q: string, limit = 12) {
  const phrase = fdaPhrase(q);
  const search = `(openfda.brand_name:${phrase}+openfda.generic_name:${phrase}+openfda.substance_name:${phrase})`;
  const data = await upstreamJson<{ meta?: { results?: { total?: number } }; results?: FdaLabel[] }>(
    `${FDA}/label.json?search=${search}&limit=${limit}${key(env)}`,
    { source: "openFDA", allow404: true },
  );
  const seen = new Set<string>();
  const results = asArray(data?.results)
    .map(normLabel)
    .filter((l) => {
      const k = `${l.brandNames[0] ?? ""}|${l.genericNames[0] ?? ""}|${l.manufacturers[0] ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((l) => ({
      id: l.id,
      setId: l.setId,
      brandNames: l.brandNames,
      genericNames: l.genericNames,
      manufacturers: l.manufacturers,
      routes: l.routes,
      productTypes: l.productTypes,
      effectiveDate: l.effectiveDate,
    }));
  return { total: data?.meta?.results?.total ?? 0, results };
}

export async function getDrugLabel(env: Env, opts: { id?: string; name?: string }): Promise<DrugLabel | null> {
  let search: string;
  if (opts.id) {
    if (!/^[a-f0-9-]{20,60}$/i.test(opts.id)) throw new ApiError(400, "invalid_input", "Invalid label id.");
    search = `id:"${opts.id}"`;
  } else if (opts.name) {
    const p = fdaPhrase(opts.name);
    search = `(openfda.generic_name:${p}+openfda.brand_name:${p}+openfda.substance_name:${p})`;
  } else return null;
  const data = await upstreamJson<{ results?: FdaLabel[] }>(`${FDA}/label.json?search=${search}&limit=${opts.id ? 1 : 25}${key(env)}`, {
    source: "openFDA",
    allow404: true,
  });
  const labels = asArray(data?.results);
  if (!labels.length) return null;
  if (opts.id || !opts.name) return normLabel(labels[0]);
  // Prefer single-ingredient prescription labels whose generic name matches the query most closely.
  const q = opts.name.toLowerCase();
  const score = (l: FdaLabel) => {
    const g = asArray(l.openfda?.generic_name).map((x) => x.toLowerCase());
    const b = asArray(l.openfda?.brand_name).map((x) => x.toLowerCase());
    const subs = asArray(l.openfda?.substance_name).length || 1;
    let sc = 0;
    if (g.includes(q)) sc += 100;
    else if (g.some((x) => x.startsWith(q))) sc += 60;
    else if (b.includes(q)) sc += 50;
    else if (b.some((x) => x.startsWith(q))) sc += 40;
    sc -= (subs - 1) * 30;
    if (asArray(l.openfda?.product_type).some((t) => t.includes("PRESCRIPTION"))) sc += 10;
    if (l.indications_and_usage) sc += 5;
    if (g.some((x) => /\d/.test(x))) sc -= 25; // generic names with embedded strengths are repackager entries
    sc -= Math.min(20, (g[0]?.length ?? 0) / 4);
    return sc;
  };
  return normLabel([...labels].sort((a, b) => score(b) - score(a))[0]);
}

export interface DrugApproval {
  applicationNumber: string;
  sponsor?: string;
  products: { brandName?: string; dosageForm?: string; route?: string; marketingStatus?: string; ingredients: string[] }[];
  originalApproval?: string;
  latestSubmission?: string;
  url: string;
}

export async function getApprovals(env: Env, name: string): Promise<DrugApproval[]> {
  const p = fdaPhrase(name);
  const data = await upstreamJson<{
    results?: {
      application_number: string;
      sponsor_name?: string;
      submissions?: { submission_type?: string; submission_status?: string; submission_status_date?: string }[];
      products?: { brand_name?: string; dosage_form?: string; route?: string; marketing_status?: string; active_ingredients?: { name?: string; strength?: string }[] }[];
    }[];
  }>(`${FDA}/drugsfda.json?search=(openfda.generic_name:${p}+openfda.brand_name:${p}+products.brand_name:${p})&limit=10${key(env)}`, {
    source: "openFDA Drugs@FDA",
    allow404: true,
  });
  return asArray(data?.results).map((r) => {
    const subs = asArray(r.submissions).filter((s) => s.submission_status === "AP");
    const orig = subs.find((s) => s.submission_type === "ORIG");
    const latest = subs.map((s) => s.submission_status_date ?? "").sort().pop();
    const appNo = r.application_number.replace(/^(NDA|ANDA|BLA)/, "");
    return {
      applicationNumber: r.application_number,
      sponsor: r.sponsor_name,
      products: asArray(r.products).slice(0, 6).map((pr) => ({
        brandName: pr.brand_name,
        dosageForm: pr.dosage_form,
        route: pr.route,
        marketingStatus: pr.marketing_status,
        ingredients: asArray(pr.active_ingredients).map((i) => [i.name, i.strength].filter(Boolean).join(" ")),
      })),
      originalApproval: fdaDate(orig?.submission_status_date),
      latestSubmission: fdaDate(latest),
      url: `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=${appNo}`,
    };
  });
}

export interface AdverseEventSummary {
  totalReports: number;
  seriousReports: number | null;
  topReactions: { term: string; count: number }[];
  lastUpdated?: string;
  query: string;
  caveat: string;
}

export const FAERS_CAVEAT =
  "FAERS reports are voluntary, unverified submissions. A report means an event occurred while a person was taking the drug — it does not establish that the drug caused the event. Counts reflect reporting patterns (which are influenced by how widely a drug is used, media attention and reporting requirements), not incidence rates.";

export async function getAdverseEvents(env: Env, name: string): Promise<AdverseEventSummary | null> {
  const p = fdaPhrase(name);
  const search = `(patient.drug.openfda.generic_name:${p}+patient.drug.openfda.brand_name:${p})`;
  const [totals, serious, counts] = await Promise.all([
    upstreamJson<{ meta?: { last_updated?: string; results?: { total?: number } } }>(`${FDA}/event.json?search=${search}&limit=1${key(env)}`, {
      source: "openFDA FAERS",
      allow404: true,
    }),
    upstreamJson<{ meta?: { results?: { total?: number } } }>(`${FDA}/event.json?search=${search}+AND+serious:1&limit=1${key(env)}`, {
      source: "openFDA FAERS",
      allow404: true,
    }).catch(() => null),
    upstreamJson<{ results?: { term: string; count: number }[] }>(
      `${FDA}/event.json?search=${search}&count=patient.reaction.reactionmeddrapt.exact&limit=15${key(env)}`,
      { source: "openFDA FAERS", allow404: true },
    ),
  ]);
  if (!totals) return null;
  return {
    totalReports: totals.meta?.results?.total ?? 0,
    seriousReports: serious?.meta?.results?.total ?? null,
    topReactions: asArray(counts?.results).map((r) => ({ term: r.term, count: r.count })),
    lastUpdated: totals.meta?.last_updated,
    query: search,
    caveat: FAERS_CAVEAT,
  };
}
