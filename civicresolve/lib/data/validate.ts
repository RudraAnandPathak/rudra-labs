import { CATEGORIES } from "./categories";
import { DEPARTMENTS } from "./departments";
import { GRIEVANCE_CATEGORIES } from "./grievance";
import { SCHEMES } from "./schemes";
import { SERVICES_CENTRAL } from "./services-central";
import { SERVICES_UP } from "./services-up";
import { GOV_HOST, SOURCES } from "./sources";
import { schemas } from "./types";
import type { Service } from "./types";

export interface Finding { level: "error" | "warning"; where: string; message: string }
const DEV = /[ऀ-ॿ]/;
const RULE_FIELDS = new Set(["residentOfUP", "ageYears", "landholdingFamily", "landHectares", "inLandRecords2019", "institutionalLandholder", "constitutionalPostHolder", "govtServiceOrPensioner", "coveredOtherSocialSecurity", "learnerLicenceDays"]);

function* biFields(v: unknown, path: string): Generator<[string, { en: string; hi: string }]> {
  if (!v || typeof v !== "object") return;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o);
  if (keys.length === 2 && typeof o.en === "string" && typeof o.hi === "string") { yield [path, o as { en: string; hi: string }]; return; }
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) yield* biFields(v[i], `${path}[${i}]`); return; }
  for (const k of keys) yield* biFields(o[k], `${path}.${k}`);
}

/**
 * The integrity gate for reference data. Run by `npm run data:validate` and by the test suite.
 * An error means the dataset must not ship: it would show a fact with no source, or point at something that does not exist.
 */
export function validateDataset(today = new Date().toISOString().slice(0, 10)): Finding[] {
  const out: Finding[] = [];
  const err = (where: string, message: string) => out.push({ level: "error", where, message });
  const warn = (where: string, message: string) => out.push({ level: "warning", where, message });
  const services: Service[] = [...SERVICES_UP, ...SERVICES_CENTRAL];

  // Sources
  const sourceIds = new Set<string>();
  const urls = new Map<string, string>();
  for (const s of SOURCES) {
    const r = schemas.source.safeParse(s);
    if (!r.success) { err(`source:${s.id}`, r.error.issues[0].message); continue; }
    if (sourceIds.has(s.id)) err(`source:${s.id}`, "duplicate source id");
    sourceIds.add(s.id);
    try {
      const u = new URL(s.url);
      if (!GOV_HOST.test(u.hostname)) err(`source:${s.id}`, `host ${u.hostname} is not an official government domain (.gov.in, .nic.in)`);
      if (u.protocol !== "https:" && u.protocol !== "http:") err(`source:${s.id}`, "url must be http(s)");
    } catch { err(`source:${s.id}`, "invalid url"); }
    if (s.retrieved > today) err(`source:${s.id}`, "retrieval date is in the future");
    if (urls.has(s.url)) warn(`source:${s.id}`, `same url as ${urls.get(s.url)}`);
    urls.set(s.url, s.id);
  }
  const needSrc = (where: string, ids: string[]) => { for (const id of ids) if (!sourceIds.has(id)) err(where, `unknown source id "${id}"`); if (!ids.length) err(where, "no source"); };

  // Departments
  const deptIds = new Set<string>();
  for (const d of DEPARTMENTS) {
    const r = schemas.department.safeParse(d);
    if (!r.success) err(`department:${d.id}`, `${r.error.issues[0].path.join(".")}: ${r.error.issues[0].message}`);
    if (deptIds.has(d.id)) err(`department:${d.id}`, "duplicate id");
    deptIds.add(d.id);
    needSrc(`department:${d.id}`, d.sources);
    for (const c of d.contacts) needSrc(`department:${d.id}.contact:${c.value}`, c.src);
  }

  // Services
  const serviceIds = new Set<string>();
  const catIds = new Set<string>(CATEGORIES.map((c) => c.id));
  for (const s of services) {
    const w = `service:${s.id}`;
    if (serviceIds.has(s.id)) err(w, "duplicate id");
    serviceIds.add(s.id);
    if (!catIds.has(s.category)) err(w, `unknown category ${s.category}`);
    if (!deptIds.has(s.departmentId)) err(w, `unknown department ${s.departmentId}`);
    needSrc(w, s.sources);
    if (s.keywords.length < 3) warn(w, "fewer than 3 search keywords");
    if (s.verification === "verified" && !s.eligibilityText.length && !s.documents.length && !s.steps.length) err(w, "marked verified but states no eligibility, documents or steps");
    if (s.verification === "needs_verification" && (s.documents.length || s.steps.length || s.fee || s.timeline)) err(w, "needs_verification services must not state documents, steps, fee or timeline");
    for (const d of s.documents) { const r = schemas.docReq.safeParse(d); if (!r.success) err(`${w}.document:${d.id}`, r.error.issues[0].message); needSrc(`${w}.document:${d.id}`, d.src); if (d.need === "conditional" && !d.condition) err(`${w}.document:${d.id}`, "conditional document needs a condition"); }
    const stepIds = new Set<string>();
    for (const x of s.steps) { if (stepIds.has(x.id)) err(`${w}.step:${x.id}`, "duplicate step id"); stepIds.add(x.id); needSrc(`${w}.step:${x.id}`, x.src); }
    for (const e of s.eligibilityText) needSrc(`${w}.eligibility`, e.src);
    for (const n of s.notes) needSrc(`${w}.note`, n.src);
    for (const c of s.channels) needSrc(`${w}.channel`, c.src);
    if (s.fee) needSrc(`${w}.fee`, s.fee.src);
    if (s.timeline) needSrc(`${w}.timeline`, s.timeline.src);
    for (const r of s.rules) { if (!RULE_FIELDS.has(r.field)) err(`${w}.rule:${r.id}`, `unknown field ${r.field}`); needSrc(`${w}.rule:${r.id}`, r.src); if (["gte", "lte", "gt", "lt", "eq"].includes(r.op) && r.value === undefined) err(`${w}.rule:${r.id}`, "comparison rule without a value"); }
    if (s.rulesComplete && !s.rules.length) err(w, "rulesComplete is true but there are no rules");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.lastVerified) || s.lastVerified > today) err(w, "bad lastVerified");
    for (const [p, v] of biFields(s, w)) if (v.hi === v.en && v.en.length > 14 && !/^[\w\s.:/?&=%#-]+$/.test(v.en.replace(/\d/g, ""))) warn(p, "Hindi text identical to English");
  }
  for (const s of services) for (const r of s.related) if (!serviceIds.has(r)) err(`service:${s.id}`, `related id "${r}" does not exist`);

  // Schemes
  const schemeIds = new Set<string>();
  for (const s of SCHEMES) {
    const w = `scheme:${s.id}`;
    if (schemeIds.has(s.id)) err(w, "duplicate id");
    schemeIds.add(s.id);
    needSrc(w, s.sources);
    if (s.serviceId && !serviceIds.has(s.serviceId)) err(w, `unknown serviceId ${s.serviceId}`);
    if (!catIds.has(s.category)) err(w, `unknown category ${s.category}`);
    for (const x of [...s.eligibility, ...s.benefits, ...s.documents, ...s.process]) needSrc(`${w}.statement`, x.src);
    if (s.deadline) needSrc(`${w}.deadline`, s.deadline.src);
    if (s.verification === "verified" && !s.eligibility.length) err(w, "verified scheme without eligibility statements");
  }

  // Grievance categories
  const gIds = new Set<string>();
  for (const g of GRIEVANCE_CATEGORIES) {
    const w = `grievance:${g.id}`;
    if (gIds.has(g.id)) err(w, "duplicate id");
    gIds.add(g.id);
    needSrc(w, g.sources);
    if (!deptIds.has(g.departmentId)) err(w, `unknown department ${g.departmentId}`);
    for (const id of g.serviceIds) if (!serviceIds.has(id)) err(w, `unknown service ${id}`);
    if (!g.channels.length) err(w, "no channel");
    for (const c of g.channels) needSrc(`${w}.channel`, c.src);
    if (g.verification === "needs_verification" && !g.caveat) err(w, "unverified route must carry a caveat");
  }
  if (!gIds.has("other")) err("grievance", 'missing fallback category "other"');

  // Bilingual completeness across everything
  const all = { services, SCHEMES, DEPARTMENTS, GRIEVANCE_CATEGORIES, CATEGORIES };
  for (const [p, v] of biFields(all, "data")) {
    if (!v.en.trim() || !v.hi.trim()) err(p, "empty English or Hindi text");
    else if (/[A-Za-z]{4,}/.test(v.en) && !DEV.test(v.hi) && v.en.length > 12 && !/^[\w\s.:/?&=%#,()+-]+$/.test(v.hi)) warn(p, "Hindi text has no Devanagari");
  }
  return out;
}
