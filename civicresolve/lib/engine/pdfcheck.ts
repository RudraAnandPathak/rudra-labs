export type PdfProblem = "not_pdf" | "empty" | "too_large" | "bad_base64";
export interface PdfPrecheck { ok: true; bytes: Uint8Array }
export interface PdfPrecheckFail { ok: false; problem: PdfProblem; message: string }

export function decodeBase64(b64: string): Uint8Array | null {
  const clean = b64.replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) return null;
  try {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}

/** Checks the declared type, the size and the PDF header ("%PDF-") before any parser sees the bytes. */
export function precheckPdf(mimeType: string, b64: string, maxBytes: number): PdfPrecheck | PdfPrecheckFail {
  if (mimeType.toLowerCase() !== "application/pdf") return { ok: false, problem: "not_pdf", message: "Only PDF files can be explained. Choose a PDF." };
  const bytes = decodeBase64(b64);
  if (!bytes) return { ok: false, problem: "bad_base64", message: "The file could not be read. Choose it again." };
  if (bytes.length === 0) return { ok: false, problem: "empty", message: "The file is empty." };
  if (bytes.length > maxBytes) return { ok: false, problem: "too_large", message: `The file is larger than the ${Math.round(maxBytes / 1024 / 1024)} MB limit.` };
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  if (!head.includes("%PDF-")) return { ok: false, problem: "not_pdf", message: "This file is not a valid PDF, even though it was named like one." };
  return { ok: true, bytes };
}
