/** Reads a bill file in the browser. PDF text is extracted here, so only text (not the file) is sent for analysis. */
export interface ReadResult {
  kind: "pdf" | "png" | "jpeg";
  text: string;
  images: { mimeType: "image/png" | "image/jpeg"; data: string }[];
  pages: number;
  scanned: boolean;
}

const MAX_SIDE = 1800;

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function canvasToJpeg(canvas: HTMLCanvasElement): Promise<string> {
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return url.slice(url.indexOf(",") + 1);
}

async function imageFileToJpeg(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare the image.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return canvasToJpeg(c);
}

export async function readDocument(file: File, kind: ReadResult["kind"]): Promise<ReadResult> {
  if (kind !== "pdf") return { kind, text: "", images: [{ mimeType: "image/jpeg", data: await imageFileToJpeg(file) }], pages: 1, scanned: true };
  const { getDocumentProxy, extractText } = await import("unpdf");
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await getDocumentProxy(buf.slice());
  const { text, totalPages } = await extractText(doc, { mergePages: true });
  const clean = text.replace(/\u0000/g, "").trim();
  if (clean.replace(/\s/g, "").length >= 80) return { kind, text: clean, images: [], pages: totalPages, scanned: false };
  // Little or no text layer: the PDF is a scan. Render the first pages as images.
  const images: ReadResult["images"] = [];
  for (let p = 1; p <= Math.min(totalPages, 3); p++) {
    const page = await doc.getPage(p);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, MAX_SIDE / Math.max(base.width, base.height));
    const vp = page.getViewport({ scale });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("This browser cannot prepare the pages.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas: c } as any).promise;
    images.push({ mimeType: "image/jpeg", data: await canvasToJpeg(c) });
  }
  return { kind, text: clean, images, pages: totalPages, scanned: true };
}

export async function readTextFile(file: File): Promise<string> {
  return file.text();
}
void toBase64;
