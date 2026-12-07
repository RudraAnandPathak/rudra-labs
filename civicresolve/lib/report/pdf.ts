import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import "regenerator-runtime/runtime";

/** Minimal report layout engine. Text is split into Devanagari and Latin runs so each uses a font that has its glyphs. */
const W = 595.28, H = 841.89, M = 48;
const C = { forest: rgb(0.063, 0.106, 0.208), green: rgb(0.192, 0.369, 0.792), text: rgb(0.145, 0.176, 0.231), muted: rgb(0.29, 0.34, 0.42), line: rgb(0.84, 0.86, 0.91), wash: rgb(0.91, 0.933, 0.988), warn: rgb(0.99, 0.95, 0.85) };
export const isDev = (ch: string) => /[ऀ-ॿ᳐-᳿꣠-ꣿ]/.test(ch);

export interface Fonts { latin: Uint8Array; latinBold: Uint8Array; dev: Uint8Array; devBold: Uint8Array }
export async function loadFonts(base = "/fonts"): Promise<Fonts> {
  const get = async (n: string) => { const r = await fetch(`${base}/${n}`); if (!r.ok) throw new Error(`Font file ${n} could not be loaded`); return new Uint8Array(await r.arrayBuffer()); };
  const [latin, latinBold, dev, devBold] = await Promise.all([get("manrope-latin-400-normal.woff"), get("manrope-latin-700-normal.woff"), get("noto-sans-devanagari-devanagari-400-normal.woff"), get("noto-sans-devanagari-devanagari-700-normal.woff")]);
  return { latin, latinBold, dev, devBold };
}

interface Run { text: string; dev: boolean }
export function splitRuns(s: string): Run[] {
  // Devanagari letters use the Devanagari font; everything else (spaces, digits, punctuation, Latin) uses the Latin font,
  // because the Devanagari font file has no ASCII punctuation. Joiners stay with the preceding Devanagari run.
  const runs: Run[] = [];
  for (const ch of s) {
    const d = isDev(ch) || (/[\u200c\u200d]/.test(ch) && runs.length > 0 && runs[runs.length - 1].dev);
    const last = runs[runs.length - 1];
    if (last && last.dev === d) last.text += ch;
    else runs.push({ text: ch, dev: d });
  }
  return runs;
}

export class Report {
  private constructor(private doc: PDFDocument, private f: { l: PDFFont; lb: PDFFont; d: PDFFont; db: PDFFont }, private title: string, private footer: string) { this.page = this.add(); }
  page: PDFPage; y = H - M;
  static async create(fonts: Fonts, title: string, footer: string) {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    doc.setTitle(title); doc.setProducer("CivicResolve"); doc.setCreator("CivicResolve");
    const f = { l: await doc.embedFont(fonts.latin, { subset: true }), lb: await doc.embedFont(fonts.latinBold, { subset: true }), d: await doc.embedFont(fonts.dev, { subset: true }), db: await doc.embedFont(fonts.devBold, { subset: true }) };
    return new Report(doc, f, title, footer);
  }
  private add() { const p = this.doc.addPage([W, H]); this.y = H - M; return p; }
  private font(dev: boolean, bold: boolean) { return dev ? (bold ? this.f.db : this.f.d) : bold ? this.f.lb : this.f.l; }
  width(s: string, size: number, bold = false) { return splitRuns(s).reduce((a, r) => a + this.font(r.dev, bold).widthOfTextAtSize(this.safe(r.text, r.dev, bold), size), 0); }
  /** Drop characters a font cannot draw instead of failing the whole report. */
  private safe(text: string, dev: boolean, bold: boolean): string {
    const font = this.font(dev, bold); const set = font.getCharacterSet(); text = text.replace(/₹/g, "Rs ");
    return [...text].filter((ch) => set.includes(ch.codePointAt(0)!)).join("");
  }
  private ensure(h: number) { if (this.y - h < M + 18) this.page = this.add(); }
  wrap(s: string, size: number, maxW: number, bold = false): string[] {
    const out: string[] = [];
    for (const para of s.split("\n")) {
      let line = "";
      for (const word of para.split(/(?<=\s)/)) {
        if (this.width((line + word).trimEnd(), size, bold) <= maxW) line += word;
        else { if (line) out.push(line.trimEnd()); line = word; while (this.width(line.trimEnd(), size, bold) > maxW && line.length > 1) { let n = line.length - 1; while (n > 1 && this.width(line.slice(0, n), size, bold) > maxW) n--; out.push(line.slice(0, n)); line = line.slice(n); } }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  private draw(s: string, x: number, y: number, size: number, bold: boolean, color = C.text) {
    let cx = x;
    for (const r of splitRuns(s)) { const t = this.safe(r.text, r.dev, bold); if (!t) continue; const font = this.font(r.dev, bold); this.page.drawText(t, { x: cx, y, size, font, color }); cx += font.widthOfTextAtSize(t, size); }
  }
  text(s: string, o: { size?: number; bold?: boolean; color?: keyof typeof C; indent?: number; gap?: number } = {}) {
    const size = o.size ?? 10, lh = size * 1.5, x = M + (o.indent ?? 0);
    for (const line of this.wrap(s, size, W - 2 * M - (o.indent ?? 0), o.bold)) { this.ensure(lh); this.y -= lh; this.draw(line, x, this.y + size * 0.3, size, o.bold ?? false, C[o.color ?? "text"]); }
    this.y -= o.gap ?? 3;
  }
  header(title: string, subtitle: string, meta: string) {
    this.page.drawRectangle({ x: 0, y: H - 92, width: W, height: 92, color: C.forest });
    this.draw("CivicResolve", M, H - 34, 11, true, rgb(0.282, 0.776, 0.851));
    this.draw(title, M, H - 60, 20, true, rgb(1, 1, 1));
    this.draw(subtitle, M, H - 78, 9.5, false, rgb(0.82, 0.87, 0.96));
    this.y = H - 92 - 16; this.text(meta, { size: 8.5, color: "muted", gap: 8 });
  }
  h2(s: string) { this.ensure(40); this.y -= 8; this.text(s, { size: 13, bold: true, color: "forest", gap: 1 }); this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.8, color: C.line }); this.y -= 4; }
  bullets(items: string[]) { for (const i of items) { this.ensure(16); const y0 = this.y; this.text(i, { indent: 12, gap: 2 }); this.page.drawCircle({ x: M + 4, y: y0 - 9.5, size: 1.6, color: C.green }); } this.y -= 2; }
  kv(rows: [string, string][]) {
    for (const [k, v] of rows) { const lines = this.wrap(v, 10, W - 2 * M - 150); this.ensure(lines.length * 15 + 4); const top = this.y; this.y -= 15; this.draw(k, M, this.y + 3, 10, true, C.muted); lines.forEach((l, i) => { if (i) this.y -= 15; this.draw(l, M + 150, this.y + 3, 10, false); }); void top; this.y -= 2; }
    this.y -= 4;
  }
  notice(s: string, title?: string) {
    const lines = this.wrap(s, 9.5, W - 2 * M - 20); const h = lines.length * 14 + (title ? 16 : 0) + 14; this.ensure(h);
    this.page.drawRectangle({ x: M, y: this.y - h, width: W - 2 * M, height: h, color: C.warn, borderColor: rgb(0.85, 0.7, 0.3), borderWidth: 0.6 });
    let y = this.y - 14; if (title) { this.draw(title, M + 10, y, 10, true, C.text); y -= 16; }
    for (const l of lines) { this.draw(l, M + 10, y, 9.5, false); y -= 14; }
    this.y -= h + 8;
  }
  table(head: string[], rows: string[][], widths?: number[]) {
    const inner = W - 2 * M; const cw = widths ?? head.map(() => inner / head.length); const size = 9;
    const rowH = (cells: string[], bold: boolean) => Math.max(...cells.map((c, i) => this.wrap(c, size, cw[i] - 8, bold).length)) * 13 + 8;
    const drawRow = (cells: string[], bold: boolean, bg?: ReturnType<typeof rgb>) => {
      const h = rowH(cells, bold); this.ensure(h); if (bg) this.page.drawRectangle({ x: M, y: this.y - h, width: inner, height: h, color: bg });
      let x = M; cells.forEach((c, i) => { this.wrap(c, size, cw[i] - 8, bold).forEach((l, j) => this.draw(l, x + 4, this.y - 14 - j * 13 + 3, size, bold, bold ? C.forest : C.text)); x += cw[i]; });
      this.y -= h; this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.4, color: C.line });
    };
    drawRow(head, true, C.wash); rows.forEach((r) => drawRow(r, false)); this.y -= 8;
  }
  /** Horizontal bars. Values are drawn with their numbers, so the chart is readable without colour. */
  bars(title: string, data: { label: string; value: number }[], unit: string) {
    if (!data.length) return; const max = Math.max(...data.map((d) => d.value), 1e-9); const lw = 110, bw = W - 2 * M - lw - 70;
    this.ensure(data.length * 18 + 30); this.text(title, { size: 10, bold: true, gap: 4 });
    for (const d of data) { this.y -= 18; this.draw(d.label.slice(0, 22), M, this.y + 3, 9, false); const w = Math.max(1, (Math.max(d.value, 0) / max) * bw); this.page.drawRectangle({ x: M + lw, y: this.y, width: w, height: 11, color: C.green }); this.draw(`${Math.round(d.value * 100) / 100} ${unit}`, M + lw + w + 5, this.y + 3, 9, false, C.muted); }
    this.y -= 10;
  }
  sources(items: string[]) { if (items.length) { this.h2("Sources"); this.bullets(items); } }
  async save(): Promise<Uint8Array> {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => { p.drawLine({ start: { x: M, y: 34 }, end: { x: W - M, y: 34 }, thickness: 0.4, color: C.line }); let x = M; for (const r of splitRuns(this.footer)) { const t = this.safe(r.text, r.dev, false); if (!t) continue; const f = this.font(r.dev, false); p.drawText(t, { x, y: 22, size: 7.5, font: f, color: C.muted }); x += f.widthOfTextAtSize(t, 7.5); } const n = `${i + 1} / ${pages.length}`; p.drawText(n, { x: W - M - this.f.l.widthOfTextAtSize(n, 7.5), y: 22, size: 7.5, font: this.f.l, color: C.muted }); });
    return this.doc.save();
  }
}
