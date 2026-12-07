import { readDocument, ExtractError, MAX_FILE_BYTES } from "../extract/read";
import { analyseDocument } from "../core/rules";
import { mergeAiExtraction } from "../core/ai";
import type { Analysis, DocText } from "../core/types";
import { api, ApiError, type DocFull } from "./api";

export type Stage = "reading" | "uploading" | "analysing" | "saving" | "ai" | "done";
export interface Progress { stage: Stage; pct: number; label: string }

/** pdf.js is loaded on demand, with its worker served from our own origin (see scripts/copy-assets.mjs). */
export async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}
export async function readFileText(name: string, bytes: Uint8Array, onProgress?: (done: number, total: number) => void): Promise<DocText> {
  const pdfjs = await loadPdfjs();
  const docxToText = async (b: Uint8Array) => {
    const mammoth = await import("mammoth");
    const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    return (mammoth.default ?? mammoth).extractRawText({ arrayBuffer: ab }).then((r: { value: string }) => r.value);
  };
  return readDocument(name, bytes, { pdfjs: pdfjs as never, docxToText }, onProgress);
}

export const friendlyError = (e: unknown): string => {
  if (e instanceof ExtractError || e instanceof ApiError) return e.message;
  return "Something went wrong while processing this file. Try again, or try a different file.";
};

export interface RunOptions { useAi: boolean; onProgress: (p: Progress) => void }

/**
 * The whole path for one file: read it here in the browser, upload the original and its text, run the rules-based analysis,
 * optionally add verified Gemini findings, and save. Nothing is shown as analysed unless every step before it succeeded.
 */
export async function processFile(file: File, opts: RunOptions): Promise<DocFull> {
  const { onProgress } = opts;
  if (file.size > MAX_FILE_BYTES) throw new ExtractError("too_large", `This file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${MAX_FILE_BYTES / 1048576} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  onProgress({ stage: "reading", pct: 5, label: "Reading the document" });
  const doc = await readFileText(file.name, bytes, (d, t) => onProgress({ stage: "reading", pct: 5 + Math.round((d / Math.max(1, t)) * 35), label: `Reading page ${d} of ${t}` }));
  onProgress({ stage: "uploading", pct: 45, label: "Saving the file" });
  const up = await api.upload(file, doc.pages);
  const id = up.document.id;
  try {
    onProgress({ stage: "analysing", pct: 62, label: "Extracting tender details" });
    let analysis: Analysis = analyseDocument(doc, file.name, new Date());
    if (opts.useAi) {
      onProgress({ stage: "ai", pct: 72, label: "Checking with Gemini" });
      try {
        const r = await api.aiExtract(id);
        analysis = mergeAiExtraction(analysis, r.extraction, doc.pages, { model: r.model, discarded: r.discarded, truncated: r.truncated });
      } catch (e) {
        analysis = { ...analysis, warnings: [...analysis.warnings, `The AI step was skipped: ${friendlyError(e)} The rules-based result below is complete without it.`] };
      }
    }
    onProgress({ stage: "saving", pct: 92, label: "Saving the analysis" });
    const saved = await api.saveAnalysis(id, analysis);
    onProgress({ stage: "done", pct: 100, label: "Done" });
    return saved;
  } catch (e) {
    // Analysis failed after the upload. Keep the file so the user can retry from the library instead of losing it.
    throw e;
  }
}

/** Re-runs the analysis on the text already stored for a tender (no re-upload). */
export async function reanalyse(id: string, name: string, kind: "pdf" | "docx" | "txt", useAi: boolean, onProgress: (p: Progress) => void): Promise<DocFull> {
  onProgress({ stage: "reading", pct: 10, label: "Loading the stored text" });
  const pages = await api.pages(id);
  const doc: DocText = { kind, pages };
  onProgress({ stage: "analysing", pct: 40, label: "Extracting tender details" });
  let analysis = analyseDocument(doc, name, new Date());
  if (useAi) {
    onProgress({ stage: "ai", pct: 60, label: "Checking with Gemini" });
    try {
      const r = await api.aiExtract(id);
      analysis = mergeAiExtraction(analysis, r.extraction, pages, { model: r.model, discarded: r.discarded, truncated: r.truncated });
    } catch (e) { analysis = { ...analysis, warnings: [...analysis.warnings, `The AI step was skipped: ${friendlyError(e)}`] }; }
  }
  onProgress({ stage: "saving", pct: 90, label: "Saving the analysis" });
  const saved = await api.saveAnalysis(id, analysis);
  onProgress({ stage: "done", pct: 100, label: "Done" });
  return saved;
}
