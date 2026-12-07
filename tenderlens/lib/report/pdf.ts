import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Block, ReportModel } from "./model";

export interface Fonts { regular: Uint8Array; bold: Uint8Array }
const A4: [number, number] = [595.28, 841.89];
const M = 48, TOP = 74, BOTTOM = 56;
const NAVY = rgb(0.04, 0.08, 0.16), BLUE = rgb(0.18, 0.42, 1), INK = rgb(0.09, 0.11, 0.16), MUTE = rgb(0.38, 0.42, 0.52), LINE = rgb(0.85, 0.87, 0.92), AMBER = rgb(0.95, 0.71, 0.27);

/** Builds the PDF report. Text is plain WinAnsi-range characters rendered with embedded IBM Plex Sans, so "Rs." is used instead of the rupee sign. */
export async function buildPdf(model: ReportModel, fonts: Fonts): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${model.title}: ${model.subtitle}`); pdf.setAuthor("TenderLens by Rudra Labs"); pdf.setCreator("TenderLens"); pdf.setProducer("TenderLens by Rudra Labs");
  const reg = await pdf.embedFont(fonts.regular, { subset: true });
  const bold = await pdf.embedFont(fonts.bold, { subset: true });
  const known = new Set(reg.getCharacterSet());
  const clean = (s: string) => [...s.replace(/\t/g, "  ")].map((c) => (c === "\n" || known.has(c.codePointAt(0)!) ? c : "?")).join("");

  let page: PDFPage; let y = 0;
  const newPage = () => { page = pdf.addPage(A4); y = A4[1] - TOP; };
  const need = (h: number) => { if (y - h < BOTTOM) newPage(); };
  const width = A4[0] - M * 2;

  const wrap = (text: string, font: PDFFont, size: number, w: number): string[] => {
    const out: string[] = [];
    for (const para of clean(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        let wd = word;
        while (font.widthOfTextAtSize(wd, size) > w) { // break very long tokens (URLs, hashes)
          let n = wd.length; while (n > 1 && font.widthOfTextAtSize(wd.slice(0, n), size) > w) n--;
          if (line) { out.push(line); line = ""; }
          out.push(wd.slice(0, n)); wd = wd.slice(n);
        }
        const t = line ? `${line} ${wd}` : wd;
        if (font.widthOfTextAtSize(t, size) > w && line) { out.push(line); line = wd; } else line = t;
      }
      out.push(line);
    }
    return out;
  };
  const draw = (lines: string[], font: PDFFont, size: number, x: number, color = INK, lead = size * 1.38) => { for (const l of lines) { need(lead); y -= lead; page.drawText(l, { x, y: y + lead * 0.22, size, font, color }); } };

  const block = (b: Block) => {
    if (b.t === "h1") { need(60); y -= 12; draw(wrap(b.text, bold, 15, width), bold, 15, M, NAVY, 20); page.drawLine({ start: { x: M, y: y - 3 }, end: { x: M + width, y: y - 3 }, thickness: 1.2, color: BLUE }); y -= 8; }
    else if (b.t === "h2" || b.t === "h3") { need(40); y -= 6; draw(wrap(b.text, bold, b.t === "h2" ? 12.5 : 11, width), bold, b.t === "h2" ? 12.5 : 11, M, NAVY, 16); y -= 2; }
    else if (b.t === "p") { draw(wrap(b.text, reg, 10, width), reg, 10, M, b.muted ? MUTE : INK, 14); y -= 5; }
    else if (b.t === "bullets") { for (const it of b.items) { const lines = wrap(it, reg, 10, width - 14); need(14 * Math.min(lines.length, 2)); page.drawCircle({ x: M + 4, y: y - 9, size: 1.8, color: BLUE }); draw(lines, reg, 10, M + 14, INK, 14); y -= 2; } y -= 4; }
    else if (b.t === "note") {
      const lines = wrap(b.text, reg, 9, width - 20); const h = lines.length * 12.4 + 16; need(h + 6);
      page.drawRectangle({ x: M, y: y - h, width, height: h, color: rgb(1, 0.97, 0.9), borderColor: AMBER, borderWidth: 0.8 });
      const top = y; y -= 8; draw(lines, reg, 9, M + 10, INK, 12.4); y = top - h - 8;
    } else if (b.t === "table") {
      const ws = (b.widths ?? b.head.map(() => 1 / b.head.length)).map((w) => w * width); const xs = ws.map((_, i) => M + ws.slice(0, i).reduce((s, v) => s + v, 0));
      const row = (cells: string[], head: boolean) => {
        const cols = cells.map((c, i) => wrap(c, head ? bold : reg, 8.6, ws[i] - 12)); const h = Math.max(...cols.map((c) => c.length)) * 11.4 + 10;
        if (y - h < BOTTOM) { newPage(); if (!head) row(b.head, true); }
        const top = y;
        if (head) page.drawRectangle({ x: M, y: top - h, width, height: h, color: rgb(0.93, 0.95, 0.99) });
        cols.forEach((c, i) => c.forEach((l, k) => page.drawText(l, { x: xs[i] + 6, y: top - 12 - k * 11.4, size: 8.6, font: head ? bold : reg, color: head ? NAVY : INK })));
        page.drawLine({ start: { x: M, y: top - h }, end: { x: M + width, y: top - h }, thickness: 0.5, color: LINE }); y = top - h;
      };
      need(40); row(b.head, true); b.rows.forEach((r) => row(r, false)); y -= 10;
    }
  };

  // Cover band on page 1
  newPage();
  page!.drawRectangle({ x: 0, y: A4[1] - 150, width: A4[0], height: 150, color: NAVY });
  page!.drawRectangle({ x: M, y: A4[1] - 54, width: 34, height: 4, color: AMBER });
  page!.drawText("TenderLens", { x: M, y: A4[1] - 42, size: 11, font: bold, color: rgb(0.7, 0.78, 1) });
  const tl = wrap(model.title, bold, 24, width); tl.forEach((l, i) => page!.drawText(l, { x: M, y: A4[1] - 84 - i * 28, size: 24, font: bold, color: rgb(1, 1, 1) }));
  const st = wrap(model.subtitle, reg, 12, width).slice(0, 2); st.forEach((l, i) => page!.drawText(l, { x: M, y: A4[1] - 112 - i * 15, size: 12, font: reg, color: rgb(0.8, 0.86, 1) }));
  y = A4[1] - 172;
  draw([`Source document: ${model.fileName}`, `Generated: ${model.generated}`, "Prepared by TenderLens, a Rudra Labs product"], reg, 9.5, M, MUTE, 13.5); y -= 6;

  model.blocks.forEach(block);

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    if (i > 0) { p.drawText("TenderLens", { x: M, y: A4[1] - 40, size: 9, font: bold, color: BLUE }); p.drawText(clean(model.subtitle).slice(0, 80), { x: M + 62, y: A4[1] - 40, size: 9, font: reg, color: MUTE }); p.drawLine({ start: { x: M, y: A4[1] - 48 }, end: { x: A4[0] - M, y: A4[1] - 48 }, thickness: 0.5, color: LINE }); }
    p.drawLine({ start: { x: M, y: 42 }, end: { x: A4[0] - M, y: 42 }, thickness: 0.5, color: LINE });
    p.drawText("TenderLens by Rudra Labs. Not legal advice or an official eligibility decision.", { x: M, y: 28, size: 8, font: reg, color: MUTE });
    const t = `Page ${i + 1} of ${pages.length}`; p.drawText(t, { x: A4[0] - M - reg.widthOfTextAtSize(t, 8), y: 28, size: 8, font: reg, color: MUTE });
  });
  return pdf.save();
}
