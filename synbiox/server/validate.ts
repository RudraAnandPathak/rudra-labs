// Minimal, dependency-free input validation for query parameters and JSON bodies.
import { ApiError } from "./core";

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function cleanText(v: unknown, max = 500): string {
  if (typeof v !== "string") return "";
  return v.replace(CONTROL_CHARS, "").trim().slice(0, max);
}

export function qStr(url: URL, name: string, opts: { max?: number; required?: boolean; pattern?: RegExp; label?: string } = {}): string {
  const raw = cleanText(url.searchParams.get(name) ?? "", opts.max ?? 300);
  if (!raw) {
    if (opts.required) throw new ApiError(400, "invalid_input", `Missing required parameter "${opts.label ?? name}".`);
    return "";
  }
  if (opts.pattern && !opts.pattern.test(raw)) {
    throw new ApiError(400, "invalid_input", `Parameter "${opts.label ?? name}" has an invalid format.`);
  }
  return raw;
}

export function qInt(url: URL, name: string, opts: { min: number; max: number; def: number }): number {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return opts.def;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new ApiError(400, "invalid_input", `Parameter "${name}" must be an integer.`);
  return Math.max(opts.min, Math.min(opts.max, n));
}

export function qEnum<T extends string>(url: URL, name: string, allowed: readonly T[], def: T): T {
  const raw = url.searchParams.get(name);
  if (!raw) return def;
  if ((allowed as readonly string[]).includes(raw)) return raw as T;
  throw new ApiError(400, "invalid_input", `Parameter "${name}" must be one of: ${allowed.join(", ")}.`);
}

export function qDate(url: URL, name: string): string {
  return qStr(url, name, { max: 10, pattern: /^\d{4}(-\d{2}(-\d{2})?)?$/ });
}

export async function readJson<T>(request: Request, maxBytes = 200_000): Promise<T> {
  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > maxBytes) throw new ApiError(413, "payload_too_large", "Request body is too large.");
  const ct = request.headers.get("content-type") ?? "";
  if (!ct.includes("application/json")) throw new ApiError(415, "unsupported_media_type", "Expected application/json.");
  const text = await request.text();
  if (text.length > maxBytes) throw new ApiError(413, "payload_too_large", "Request body is too large.");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(400, "invalid_json", "Request body is not valid JSON.");
  }
}

/** Escape a user phrase for use inside a quoted Europe PMC / Lucene field query. */
export function luceneQuote(s: string): string {
  return `"${s.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim()}"`;
}

export const ID_PATTERNS = {
  nct: /^NCT\d{8}$/i,
  pmid: /^\d{1,9}$/,
  pmcid: /^PMC\d{1,9}$/i,
  uniprot: /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})(-\d+)?$/i,
  ncbiGene: /^\d{1,10}$/,
  ensemblGene: /^ENS[A-Z]*G\d{11}(\.\d+)?$/i,
  efo: /^[A-Za-z]+_[A-Za-z0-9]+$/,
  chembl: /^CHEMBL\d{1,10}$/i,
  pdb: /^[0-9][A-Za-z0-9]{3}$/,
  docId: /^[a-f0-9]{32}$/,
  gho: /^[A-Za-z0-9_]{2,60}$/,
};
