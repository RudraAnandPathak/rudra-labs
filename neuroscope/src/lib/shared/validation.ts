/** Input validation shared by the app, the Pages Functions and the tests. Everything from outside the process passes through here. */
export class ValidationError extends Error { constructor(message: string) { super(message); this.name = "ValidationError"; } }

export const LIMITS = { question: 500, evidenceItems: 8, evidenceText: 1400, title: 400, authors: 200, venue: 200, body: 24000, liveQuery: 200 } as const;

export interface EvidenceItem { id: number; title: string; authors: string; year: number; venue: string; doi: string | null; kind: string; text: string }
export interface AssistantRequest { question: string; evidence: EvidenceItem[] }

/** Collapse whitespace and drop control characters. */
export function cleanText(s: unknown, max: number): string {
  if (typeof s !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
export function parseDoi(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "").toLowerCase();
  return /^10\.\d{4,9}\/[^\s"<>]{1,200}$/.test(t) ? t : null;
}
export function parseAssistantRequest(body: unknown): AssistantRequest {
  if (!body || typeof body !== "object") throw new ValidationError("Send JSON: { question, evidence }.");
  const b = body as Record<string, unknown>;
  const question = cleanText(b.question, LIMITS.question);
  if (question.length < 5) throw new ValidationError("Please ask a question of at least a few words.");
  if (!Array.isArray(b.evidence)) throw new ValidationError("evidence must be a list of retrieved papers.");
  if (b.evidence.length < 1 || b.evidence.length > LIMITS.evidenceItems) throw new ValidationError(`Provide between 1 and ${LIMITS.evidenceItems} evidence items.`);
  const evidence = b.evidence.map((raw, i): EvidenceItem => {
    const e = (raw ?? {}) as Record<string, unknown>;
    const year = Number(e.year), id = Number(e.id);
    if (!Number.isInteger(id) || id < 0) throw new ValidationError(`Evidence item ${i + 1} has an invalid id.`);
    if (!Number.isInteger(year) || year < 1500 || year > 2100) throw new ValidationError(`Evidence item ${i + 1} has an invalid year.`);
    const title = cleanText(e.title, LIMITS.title), text = cleanText(e.text, LIMITS.evidenceText);
    if (!title || text.length < 40) throw new ValidationError(`Evidence item ${i + 1} needs a title and abstract text.`);
    return { id, title, year, authors: cleanText(e.authors, LIMITS.authors), venue: cleanText(e.venue, LIMITS.venue), doi: parseDoi(e.doi), kind: cleanText(e.kind, 40), text };
  });
  return { question, evidence };
}
export function parseLiveQuery(q: string | null): string {
  if ((q ?? "").length > LIMITS.liveQuery) throw new ValidationError(`Query must be at most ${LIMITS.liveQuery} characters.`);
  const t = cleanText(q ?? "", LIMITS.liveQuery);
  if (t.length < 3) throw new ValidationError("Query must be at least 3 characters.");
  return t;
}
export function parseIntParam(v: string | null, def: number, min: number, max: number): number {
  if (v === null || v === "") return def; if (!/^\d{1,6}$/.test(v)) throw new ValidationError("Invalid number in query string."); const n = Number(v);
  return Math.min(max, Math.max(min, n));
}
