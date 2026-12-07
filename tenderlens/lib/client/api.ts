import type { Analysis, ChecklistItem, CompanyProfile, Evidence, TenderStatus } from "../core/types";
import type { Answer, AiExtraction } from "../core/ai";
import { workspaceKey } from "./storage";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export interface DocSummary {
  id: string; name: string; kind: "pdf" | "docx" | "txt"; size: number; pageCount: number; charCount: number; processing: "uploaded" | "analysed" | "failed";
  analysisMode: string | null; analysedAt: string | null; title: string | null; referenceNo: string | null; authority: string | null; estValue: number | null; emdAmount: number | null;
  deadline: string | null; tenderStatus: TenderStatus; notes: string; createdAt: string; updatedAt: string; deletedAt: string | null;
}
export interface DocFull extends DocSummary { analysis: Analysis | null }
export interface Stats { tenders: number; analysed: number; documentsProcessed: number; pagesProcessed: number; checklist: { total: number; done: number }; activity: { id: string; type: string; message: string; at: string; documentId: string | null }[] }
export interface ReportRow { id: string; format: "pdf" | "docx" | "csv"; size: number; createdAt: string }

async function call<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-workspace-key", workspaceKey());
  let body = init.body;
  if (init.json !== undefined) { headers.set("content-type", "application/json"); body = JSON.stringify(init.json); }
  let res: Response;
  try { res = await fetch(`/api${path}`, { ...init, headers, body }); } catch { throw new ApiError(0, "network", "Could not reach the server. Check your connection and try again."); }
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("application/json")) {
    if (res.ok) return res as unknown as T;
    throw new ApiError(res.status, "server_error", res.status === 404 ? "The server is not running the TenderLens API here." : "The server returned an unexpected response.");
  }
  const data = await res.json();
  if (!res.ok || data?.ok === false) throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? "Something went wrong. Try again.");
  return data as T;
}

export const api = {
  health: () => call<{ ok: true; version: string; services: { database: boolean; storage: boolean; ai: boolean } }>("/health"),
  listDocs: (deleted = false) => call<{ documents: DocSummary[] }>(`/documents${deleted ? "?deleted=1" : ""}`).then((r) => r.documents),
  getDoc: (id: string) => call<{ document: DocFull }>(`/documents/${id}`).then((r) => r.document),
  upload: (file: File, pages: { n: number; text: string }[]) => {
    const f = new FormData(); f.set("file", file); f.set("pages", JSON.stringify(pages));
    return call<{ document: DocSummary; duplicateOf: string | null }>("/documents", { method: "POST", body: f });
  },
  saveAnalysis: (id: string, analysis: Analysis) => call<{ document: DocFull }>(`/documents/${id}/analysis`, { method: "PUT", json: { analysis } }).then((r) => r.document),
  patchDoc: (id: string, patch: { tenderStatus?: TenderStatus; notes?: string; name?: string; restore?: boolean }) => call<{ document: DocFull }>(`/documents/${id}`, { method: "PATCH", json: patch }).then((r) => r.document),
  deleteDoc: (id: string, permanent = false) => call<{ ok: true }>(`/documents/${id}${permanent ? "?permanent=1" : ""}`, { method: "DELETE" }),
  pages: (id: string) => call<{ pages: { n: number; text: string }[] }>(`/documents/${id}/text`).then((r) => r.pages),
  getChecklist: (id: string) => call<{ items: ChecklistItem[] }>(`/documents/${id}/checklist`).then((r) => r.items),
  saveChecklist: (id: string, items: ChecklistItem[]) => call<{ saved: number }>(`/documents/${id}/checklist`, { method: "PUT", json: { items } }),
  getProfile: () => call<{ profile: CompanyProfile | null }>("/profile").then((r) => r.profile),
  saveProfile: (p: CompanyProfile) => call<{ ok: true }>("/profile", { method: "PUT", json: p }),
  stats: () => call<Stats & { ok: true }>("/stats"),
  reports: (id: string) => call<{ reports: ReportRow[] }>(`/documents/${id}/reports`).then((r) => r.reports),
  saveReport: (id: string, format: "pdf" | "docx" | "csv", bytes: Uint8Array | Blob) => call<{ report: ReportRow }>(`/documents/${id}/reports?format=${format}`, { method: "POST", body: bytes as BodyInit }),
  aiExtract: (documentId: string) => call<{ extraction: AiExtraction; discarded: number; truncated: boolean; model: string }>("/ai/extract", { method: "POST", json: { documentId, consent: true } }),
  aiAsk: (documentId: string, question: string, history: { q: string; a: string }[]) => call<{ answer: Answer; model: string | null }>("/ai/ask", { method: "POST", json: { documentId, question, consent: true, history } }),
  aiSummary: (documentId: string) => call<{ summary: { text: string; generatedAt: string; model?: string } }>("/ai/summary", { method: "POST", json: { documentId, consent: true } }).then((r) => r.summary),
  deleteAll: () => call<{ ok: true }>("/workspace", { method: "DELETE", json: { confirm: "DELETE ALL" } }),
};

/** Fetches a protected file with the workspace key and saves it, because a plain link cannot send the key header. */
export async function downloadFrom(path: string, filename: string) {
  const res = await fetch(`/api${path}`, { headers: { "x-workspace-key": workspaceKey() } });
  if (!res.ok) throw new ApiError(res.status, "download_failed", "The file could not be downloaded.");
  saveBlob(await res.blob(), filename);
}
export async function fetchBlob(path: string): Promise<Blob> {
  const res = await fetch(`/api${path}`, { headers: { "x-workspace-key": workspaceKey() } });
  if (!res.ok) throw new ApiError(res.status, "download_failed", "The file could not be loaded.");
  return res.blob();
}
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export type { Evidence };
