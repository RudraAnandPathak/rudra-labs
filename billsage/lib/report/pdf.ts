/** Draws the report PDF in the browser with pdf-lib. No bill content leaves the device to make it. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ReportModel, ReportSection } from "./model";

const A4 = { w: 595.28, h: 841.89 };
const M = 48;
const INK = rgb(0.07, 0.125, 0.18);
const MUTED = rgb(0.33, 0.38, 0.43);
const LINE = rgb(0.85, 0.87, 0.9);
const BRAND = rgb(0.09, 0.34, 0.67);
const BAR = rgb(0.145, 0.49, 0.878);

const MAP: Record<string, string> = { "₹": "Rs ", "≥": ">=", "≤": "<=", "→": "->", "−": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "•": "-", " ": " ", "×": "x" };

class Writer {
  page!: PDFPage;
  y = 0;
  n = 0;
  constructor(public doc: PDFDocument, public font: PDFFont, public bold: PDFFont, public footer: string) {
    this.newPage();
  }
  clean(s: string): string {
    let out = "";
    for (const ch of s.replace(/\r/g, "")) {
      const c = MAP[ch] ?? ch;
      for (const x of c) {
        if (x === "\n") out += x;
        else {
          try {
            this.font.encodeText(x);
            out += x;
          } catch {
            out += "?";
          }
        }
      }
    }
    return out;
  }
  newPage() {
    this.page = this.doc.addPage([A4.w, A4.h]);
    this.n++;
    this.y = A4.h - M;
    this.page.drawText(this.footer, { x: M, y: 26, size: 8, font: this.font, color: MUTED });
    this.page.drawText(`Page ${this.n}`, { x: A4.w - M - 40, y: 26, size: 8, font: this.font, color: MUTED });
  }
  ensure(h: number) {
    if (this.y - h < M + 14) this.newPage();
  }
  wrap(text: string, size: number, width: number, font = this.font): string[] {
    const lines: string[] = [];
    for (const para of this.clean(text).split("\n")) {
      if (!para.trim()) {
        lines.push("");
        continue;
      }
      const lead = para.match(/^\s*/)![0].length;
      let cur = " ".repeat(lead);
      for (const word of para.trim().split(/\s+/)) {
        const test = cur.trim() ? `${cur} ${word}` : `${cur}${word}`;
        if (font.widthOfTextAtSize(test, size) <= width) cur = test;
        else {
          if (cur.trim()) lines.push(cur);
          // break an over-long word
          let w = word;
          while (font.widthOfTextAtSize(w, size) > width) {
            let i = w.length - 1;
            while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > width) i--;
            lines.push(w.slice(0, i));
            w = w.slice(i);
          }
          cur = w;
        }
      }
      lines.push(cur);
    }
    return lines;
  }
  text(t: string, o: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) {
    const size = o.size ?? 10;
    const font = o.bold ? this.bold : this.font;
    const x = M + (o.indent ?? 0);
    for (const l of this.wrap(t, size, A4.w - M - x, font)) {
      this.ensure(size * 1.45);
      this.y -= size * 1.35;
      if (l) this.page.drawText(l, { x, y: this.y, size, font, color: o.color ?? INK });
    }
    this.y -= o.gap ?? 4;
  }
  heading(t: string) {
    this.ensure(48);
    this.y -= 12;
    this.page.drawLine({ start: { x: M, y: this.y + 4 }, end: { x: A4.w - M, y: this.y + 4 }, thickness: 0.7, color: LINE });
    this.y -= 6;
    this.text(t, { size: 14, bold: true, color: BRAND, gap: 6 });
  }
  bullets(items: string[]) {
    for (const b of items) {
      const sub = b.startsWith("   ");
      this.text(`${sub ? "" : "-  "}${b.trim()}`, { indent: sub ? 26 : 8, size: 9.5, gap: 2 });
    }
    this.y -= 4;
  }
  table(head: string[], rows: string[][], align?: ("l" | "r")[]) {
    const width = A4.w - 2 * M;
    const cols = head.length;
    const sizes = head.map((h, i) => Math.max(h.length, ...rows.map((r) => Math.min((r[i] ?? "").length, 60))));
    const total = sizes.reduce((a, b) => a + b, 0) || 1;
    const w = sizes.map((s) => Math.max(width * 0.12, (s / total) * width));
    const scale = width / w.reduce((a, b) => a + b, 0);
    const cw = w.map((x) => x * scale);
    const size = 8.5;
    const drawRow = (cells: string[], isHead: boolean) => {
      const wrapped = cells.map((c, i) => this.wrap(c ?? "", size, cw[i] - 8, isHead ? this.bold : this.font));
      const h = Math.max(...wrapped.map((l) => l.length)) * size * 1.3 + 8;
      this.ensure(h);
      if (isHead) this.page.drawRectangle({ x: M, y: this.y - h, width, height: h, color: rgb(0.95, 0.96, 0.97) });
      let x = M;
      wrapped.forEach((lines, i) => {
        lines.forEach((l, k) => {
          const font = isHead ? this.bold : this.font;
          const tw = font.widthOfTextAtSize(l, size);
          const tx = align?.[i] === "r" ? x + cw[i] - 4 - tw : x + 4;
          if (l) this.page.drawText(l, { x: tx, y: this.y - 4 - size - k * size * 1.3 + 2, size, font, color: INK });
        });
        x += cw[i];
      });
      this.y -= h;
      this.page.drawLine({ start: { x: M, y: this.y }, end: { x: M + width, y: this.y }, thickness: 0.4, color: LINE });
    };
    drawRow(head, true);
    for (const r of rows) drawRow(r, false);
    this.y -= 8;
    void cols;
  }
  chart(c: NonNullable<ReportSection["chart"]>) {
    const pts = c.points.slice(-24);
    if (!pts.length) return;
    const h = 120;
    this.ensure(h + 44);
    this.text(c.title, { size: 9.5, bold: true, gap: 6 });
    const x0 = M + 36;
    const width = A4.w - M - x0;
    const base = this.y - h;
    const max = Math.max(...pts.map((p) => p.value), 1);
    this.page.drawLine({ start: { x: x0, y: base }, end: { x: x0 + width, y: base }, thickness: 0.7, color: rgb(0.76, 0.76, 0.76) });
    this.page.drawText(String(Math.round(max)), { x: M, y: base + h - 8, size: 7.5, font: this.font, color: MUTED });
    this.page.drawText("0", { x: M + 24, y: base - 2, size: 7.5, font: this.font, color: MUTED });
    const slot = width / pts.length;
    const bw = Math.min(18, slot * 0.6);
    pts.forEach((p, i) => {
      const bh = (p.value / max) * (h - 16);
      const x = x0 + i * slot + (slot - bw) / 2;
      this.page.drawRectangle({ x, y: base, width: bw, height: Math.max(1, bh), color: BAR });
      const lab = this.clean(p.label).slice(0, 8);
      if (pts.length <= 12 || i % 2 === 0) this.page.drawText(lab, { x: x - 2, y: base - 11, size: 6.5, font: this.font, color: MUTED });
      if (pts.length <= 8) this.page.drawText(String(Math.round(p.value * 10) / 10), { x, y: base + bh + 3, size: 7, font: this.font, color: INK });
    });
    this.y = base - 24;
  }
}

async function start(footer: string) {
  const doc = await PDFDocument.create();
  doc.setCreator("BillSage");
  doc.setProducer("BillSage");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  return { doc, w: new Writer(doc, font, bold, footer) };
}

export async function reportPdf(r: ReportModel): Promise<Uint8Array> {
  const { doc, w } = await start("BillSage report. Estimates and checks only; not a finding of overcharging.");
  doc.setTitle(r.title);
  w.text(r.title, { size: 22, bold: true, gap: 2 });
  w.text(r.subtitle, { size: 11, color: MUTED, gap: 2 });
  w.text(`Generated ${r.generatedAt.slice(0, 10)}`, { size: 9, color: MUTED, gap: 8 });
  r.sections.forEach((s, i) => {
    w.heading(`${i + 1}. ${s.title}`);
    s.paragraphs?.forEach((p) => w.text(p, { size: 10, gap: 5 }));
    if (s.chart) w.chart(s.chart);
    if (s.table) w.table(s.table.head, s.table.rows, s.table.align);
    if (s.bullets) w.bullets(s.bullets);
  });
  return doc.save();
}

export async function complaintPdf(subject: string, body: string): Promise<Uint8Array> {
  const { doc, w } = await start("Draft prepared with BillSage. Review before sending; BillSage does not submit it.");
  doc.setTitle(subject);
  w.text(subject, { size: 13, bold: true, gap: 10 });
  for (const para of body.split(/\n\n/)) w.text(para, { size: 10.5, gap: 8 });
  return doc.save();
}
