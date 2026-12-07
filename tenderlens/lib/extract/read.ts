import { partsFromText } from "../core/text";
import type { DocKind, DocText, Page } from "../core/types";

export type ExtractErrorCode = "unsupported_type" | "type_mismatch" | "too_large" | "encrypted" | "corrupt" | "empty";
export class ExtractError extends Error {
  constructor(public code: ExtractErrorCode, message: string) { super(message); }
}

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_PAGES = 500;
export const MAX_CHARS = 2_500_000;
export const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
export const MIME: Record<DocKind, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", txt: "text/plain" };

const startsWith = (b: Uint8Array, s: string, at = 0) => [...s].every((c, i) => b[at + i] === c.charCodeAt(0));

/**
 * Decides the file type from the file name AND the first bytes. A renamed file is refused rather than guessed at.
 * Used in the browser before parsing and again in the Pages Function before anything is stored.
 */
export function detectKind(name: string, bytes: Uint8Array): DocKind {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  if (ext !== "pdf" && ext !== "docx" && ext !== "txt") throw new ExtractError("unsupported_type", "Only PDF, DOCX and TXT files are supported.");
  if (bytes.length === 0) throw new ExtractError("empty", "The file is empty.");
  if (ext === "pdf") { if (!startsWith(bytes.subarray(0, 1024), "%PDF-") && ![...Array(Math.min(bytes.length, 1024) - 4).keys()].some((i) => startsWith(bytes, "%PDF-", i))) throw new ExtractError("type_mismatch", "This file is named .pdf but is not a PDF."); return "pdf"; }
  if (ext === "docx") { if (!startsWith(bytes, "PK\x03\x04")) throw new ExtractError("type_mismatch", "This file is named .docx but is not a Word document."); return "docx"; }
  const head = bytes.subarray(0, 4096);
  if (head.includes(0) || startsWith(bytes, "%PDF-") || startsWith(bytes, "PK\x03\x04")) throw new ExtractError("type_mismatch", "This file is named .txt but does not contain plain text.");
  return "txt";
}

interface PdfjsLike {
  getDocument(src: { data: Uint8Array; isEvalSupported?: boolean; disableFontFace?: boolean; useSystemFonts?: boolean }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: any[] }>; cleanup?(): void }> }>; destroy(): Promise<void> };
}
export interface ReadDeps {
  pdfjs?: PdfjsLike;
  docxToText?: (bytes: Uint8Array) => Promise<string>;
}

/** Rebuilds lines from PDF text items: a new line when the baseline moves, a wide gap for table-like columns. */
export function linesFromItems(items: { str: string; transform: number[]; width: number; hasEOL?: boolean }[]): string {
  const lines: string[] = []; let line = ""; let lastY: number | null = null; let lastEnd = 0; let lastSize = 10;
  for (const it of items) {
    if (!it.str) { if (it.hasEOL && line) { lines.push(line); line = ""; lastY = null; } continue; }
    const [, , , d, x, y] = it.transform; const size = Math.abs(d) || 10;
    if (lastY !== null && Math.abs(y - lastY) > size * 0.5) { lines.push(line); line = ""; lastEnd = 0; }
    if (line) { const gap = x - lastEnd; line += gap > size * 2.5 ? "   " : gap > size * 0.15 || /\s$/.test(line) === false && gap > 0.5 ? " " : ""; }
    line += it.str; lastY = y; lastEnd = x + it.width; lastSize = size;
    if (it.hasEOL) { lines.push(line); line = ""; lastY = null; lastEnd = 0; }
  }
  void lastSize;
  if (line) lines.push(line);
  return lines.map((l) => l.replace(/[ \t]+$/g, "")).join("\n");
}

export async function readPdf(bytes: Uint8Array, pdfjs: PdfjsLike, onProgress?: (done: number, total: number) => void): Promise<Page[]> {
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
  let doc;
  try { doc = await task.promise; }
  catch (e) {
    const n = (e as Error)?.name ?? "";
    if (/Password/i.test(n)) throw new ExtractError("encrypted", "This PDF is password protected. Remove the password and upload it again.");
    throw new ExtractError("corrupt", "This PDF could not be read. It may be damaged.");
  }
  if (doc.numPages > MAX_PAGES) { await task.destroy().catch(() => undefined); throw new ExtractError("too_large", `This PDF has ${doc.numPages} pages. The limit is ${MAX_PAGES}.`); }
  const pages: Page[] = []; let chars = 0;
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const tc = await page.getTextContent();
      const text = linesFromItems(tc.items.filter((i: any) => typeof i.str === "string"));
      page.cleanup?.();
      chars += text.length;
      if (chars > MAX_CHARS) throw new ExtractError("too_large", "This document has more text than can be processed in one analysis.");
      pages.push({ n, text });
      onProgress?.(n, doc.numPages);
    }
  } catch (e) {
    if (e instanceof ExtractError) throw e;
    throw new ExtractError("corrupt", "This PDF could not be read. It may be damaged.");
  } finally { await task.destroy().catch(() => undefined); }
  return pages;
}

/** Reads a file into pages of plain text. Never executes anything in the document; only text is taken from it. */
export async function readDocument(name: string, bytes: Uint8Array, deps: ReadDeps, onProgress?: (done: number, total: number) => void): Promise<DocText> {
  if (bytes.length > MAX_FILE_BYTES) throw new ExtractError("too_large", `The file is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
  const kind = detectKind(name, bytes);
  let pages: Page[];
  if (kind === "pdf") {
    if (!deps.pdfjs) throw new Error("PDF reader not available");
    pages = await readPdf(bytes, deps.pdfjs, onProgress);
  } else if (kind === "docx") {
    if (!deps.docxToText) throw new Error("DOCX reader not available");
    let text: string;
    try { text = await deps.docxToText(bytes); } catch { throw new ExtractError("corrupt", "This Word document could not be read. It may be damaged or not a real .docx file."); }
    pages = partsFromText(text);
  } else {
    const text = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "");
    pages = partsFromText(text);
  }
  const chars = pages.reduce((a, p) => a + p.text.length, 0);
  if (chars > MAX_CHARS) throw new ExtractError("too_large", "This document has more text than can be processed in one analysis.");
  if (chars === 0 && kind !== "pdf") throw new ExtractError("empty", "No text was found in this file.");
  return { kind, pages };
}
