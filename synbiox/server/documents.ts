// Uploaded document handling: validation, text extraction (PDF/DOCX/TXT), chunking and keyword retrieval.
// Documents are never executed: PDFs are parsed for text only, DOCX is read as XML from the zip container.
import { unzipSync, strFromU8 } from "fflate";
import { ApiError } from "./core";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_EXTRACTED_CHARS = 400_000;
export const DOC_TTL_MS = 7 * 24 * 3600 * 1000;

export type DocKind = "pdf" | "docx" | "txt";

export function detectKind(name: string, bytes: Uint8Array): DocKind {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (ext === "pdf") {
    if (head.startsWith("%PDF-")) return "pdf";
    throw new ApiError(415, "invalid_file", "The file has a .pdf extension but is not a valid PDF.");
  }
  if (ext === "docx") {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "docx";
    throw new ApiError(415, "invalid_file", "The file has a .docx extension but is not a valid DOCX (zip) container.");
  }
  if (ext === "txt" || ext === "md") {
    // Reject binary content masquerading as text.
    const sample = bytes.slice(0, 4096);
    let nul = 0;
    for (const b of sample) if (b === 0) nul++;
    if (nul > 0) throw new ApiError(415, "invalid_file", "The text file appears to contain binary data.");
    return "txt";
  }
  throw new ApiError(415, "unsupported_file", "Unsupported file type. Upload a PDF, DOCX or TXT file.");
}

export function docxToText(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      // Only inflate the main document part, and refuse suspiciously large entries (zip-bomb guard).
      filter: (f) => {
        if (f.name !== "word/document.xml") return false;
        if (f.originalSize > 25 * 1024 * 1024) throw new ApiError(413, "invalid_file", "The DOCX content is too large to process.");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(415, "invalid_file", "The DOCX file could not be opened (corrupt or encrypted).");
  }
  const xml = files["word/document.xml"];
  if (!xml) throw new ApiError(415, "invalid_file", "The DOCX file has no main document part.");
  const s = strFromU8(xml);
  return s
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function pdfToText(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  try {
    const pdf = await getDocumentProxy(bytes);
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pages = (text as string[]).map((t, i) => `[Page ${i + 1}]\n${t}`);
    return { text: pages.join("\n\n"), pages: totalPages };
  } catch {
    throw new ApiError(422, "extraction_failed", "Text could not be extracted from this PDF (it may be encrypted or scanned images without a text layer).");
  }
}

export function txtToText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

export async function extractText(kind: DocKind, bytes: Uint8Array): Promise<{ text: string; pages?: number }> {
  let out: { text: string; pages?: number };
  if (kind === "pdf") out = await pdfToText(bytes);
  else if (kind === "docx") out = { text: docxToText(bytes) };
  else out = { text: txtToText(bytes) };
  const text = out.text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").trim();
  if (text.length < 20) throw new ApiError(422, "extraction_failed", "No readable text was found in this document.");
  return { text: text.slice(0, MAX_EXTRACTED_CHARS), pages: out.pages };
}

/** Split text into ~target-sized chunks on paragraph/sentence boundaries with overlap. */
export function chunkText(text: string, target = 1200, overlap = 200): string[] {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  const push = () => {
    if (cur.trim()) chunks.push(cur.trim());
  };
  for (const p of paras) {
    if (p.length > target * 1.5) {
      // Long paragraph: split by sentences.
      const sentences = p.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [p];
      for (const s of sentences) {
        if ((cur + " " + s).length > target && cur) {
          push();
          cur = cur.slice(-overlap) + " " + s;
        } else cur += (cur ? " " : "") + s;
      }
      continue;
    }
    if ((cur + "\n\n" + p).length > target && cur) {
      push();
      cur = cur.slice(-overlap) + "\n\n" + p;
    } else cur += (cur ? "\n\n" : "") + p;
  }
  push();
  // Hard split anything still oversized (e.g. text without punctuation).
  return chunks.flatMap((c) => {
    if (c.length <= target * 2) return [c];
    const parts: string[] = [];
    for (let i = 0; i < c.length; i += target) parts.push(c.slice(Math.max(0, i - overlap), i + target));
    return parts;
  });
}

const STOP = new Set(
  "a an the and or of to in on for with by from as at is are was were be been being this that these those it its into than then there their they we our you your he she his her not no do does did can could would should may might will shall what which who whom whose why how when where".split(" "),
);

export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9α-ω\- ]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** BM25 ranking of chunks against a query. Returns indices of the best chunks. */
export function rankChunks(chunks: string[], query: string, k = 5): { index: number; score: number }[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length || !chunks.length) return chunks.slice(0, k).map((_, i) => ({ index: i, score: 0 }));
  const docs = chunks.map(tokenize);
  const N = docs.length;
  const avgdl = docs.reduce((a, d) => a + d.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const t of q) df.set(t, docs.filter((d) => d.includes(t)).length);
  const k1 = 1.4;
  const b = 0.75;
  const scored = docs.map((d, i) => {
    const tf = new Map<string, number>();
    for (const t of d) if (df.has(t)) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of q) {
      const f = tf.get(t) ?? 0;
      if (!f) continue;
      const n = df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avgdl)));
    }
    return { index: i, score };
  });
  const ranked = scored.sort((a, b2) => b2.score - a.score);
  const positive = ranked.filter((r) => r.score > 0).slice(0, k);
  // If nothing matches lexically (e.g. "summarise this document"), fall back to the opening chunks.
  return positive.length ? positive : chunks.slice(0, Math.min(k, 3)).map((_, i) => ({ index: i, score: 0 }));
}

export function newDocId(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
