/**
 * PDF export of a Report with jsPDF (loaded lazily by the caller). Charts and tables are drawn as vectors, so text stays selectable.
 * jsPDF's built-in fonts only cover Latin-1 (WinAnsi), so text is mapped through pdfSafe() and reports are English only.
 */
import type { jsPDF as JsPDF } from 'jspdf';
import type { Report, ReportChart, ReportTable } from '../../shared/report';
export { reportFileName } from '../../shared/report';
import { CHART_COLORS, niceTicks, tickLabel } from '../../shared/report-html';

const MAP: Record<string, string> = { '–': '-', '—': '-', '−': '-', '‑': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '→': '->', '≥': '>=', '≤': '<=', '≈': '~', '×': 'x', 'β': 'beta', 'σ': 'sd', 'μ': 'mean', '•': '-', '·': '-', ' ': ' ', ' ': ' ', ' ': ' ', 'ı': 'i', 'İ': 'I' };
/** Maps text to characters jsPDF's standard fonts can draw. Anything outside Latin-1 that is not mapped becomes '?'. */
export function pdfSafe(s: unknown): string {
  return String(s).replace(/[^\x20-\x7E\xA0-\xFF\n]/g, (ch) => MAP[ch] ?? (ch.normalize('NFD').replace(/[̀-ͯ]/g, '').match(/^[\x20-\x7E]$/) ? ch.normalize('NFD').replace(/[̀-ͯ]/g, '') : '?'));
}
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const W = 210, H = 297, M = 15, CW = W - 2 * M, TOP = 22, BOT = H - 18;

export async function buildPdf(r: Report, opts: { compress?: boolean } = {}): Promise<JsPDF> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: opts.compress ?? true });
  doc.setProperties({ title: pdfSafe(r.title), subject: 'MacroVista research report', author: 'MacroVista, a Rudra Labs project', creator: 'MacroVista' });
  let y = TOP; const date = r.generatedAt.slice(0, 10);
  const ensure = (h: number) => { if (y + h > BOT) { doc.addPage(); y = TOP; } };
  const text = (t: string, size: number, o: { bold?: boolean; color?: string; gap?: number; indent?: number; w?: number } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...hex(o.color ?? '#1b2233'));
    const lines = doc.splitTextToSize(pdfSafe(t), (o.w ?? CW) - (o.indent ?? 0)) as string[]; const lh = size * 0.4;
    for (const ln of lines) { ensure(lh + 0.5); y += lh; doc.text(ln, M + (o.indent ?? 0), y); y += 0.5; }
    y += o.gap ?? 1.5;
  };
  const h2 = (t: string) => { ensure(14); y += 3; text(t, 13, { bold: true, color: '#1f4fd8', gap: 0.5 }); doc.setDrawColor(...hex('#d9dde5')); doc.line(M, y, W - M, y); y += 2.5; };
  const list = (a: string[]) => a.forEach((t) => { ensure(6); doc.setFontSize(9.5); doc.setTextColor(...hex('#1b2233')); const yy = y; text(t, 9.5, { indent: 4, gap: 1 }); doc.text('-', M + 1, yy + 3.8); });

  const table = (t: ReportTable) => {
    const n = t.head.length, wt = t.head.map((h, i) => Math.min(34, Math.max(7, Math.sqrt(Math.max(String(h).length, ...t.rows.map((rw) => String(rw[i] ?? '').length))) * 4.2)));
    const sum = wt.reduce((a, b) => a + b, 0), cw = wt.map((w) => (w / sum) * CW); const fs = n > 5 ? 7.2 : 8; const lh = fs * 0.38;
    const height = (cells: (string | number)[], head: boolean) => { doc.setFont('helvetica', head ? 'bold' : 'normal'); doc.setFontSize(fs); return Math.max(...cells.map((c, i) => (doc.splitTextToSize(pdfSafe(c), cw[i] - 2.4) as string[]).length)) * lh + 2; };
    // Keep a table that fits on one page together, so no lone row is stranded on the next page. Longer tables need a caption, header and three rows before a break.
    const total = height(t.head, true) + t.rows.reduce((a, r) => a + height(r, false), 0) + (t.caption ? 7 : 0) + 3; const lead = height(t.head, true) + t.rows.slice(0, 3).reduce((a, r) => a + height(r, false), 0) + (t.caption ? 7 : 0);
    ensure(total <= BOT - TOP ? total : lead);
    if (t.caption) text(t.caption, 9.5, { bold: true, gap: 1 });
    const row = (cells: (string | number)[], head: boolean) => {
      doc.setFont('helvetica', head ? 'bold' : 'normal'); doc.setFontSize(fs);
      const wrapped = cells.map((c, i) => doc.splitTextToSize(pdfSafe(c), cw[i] - 2.4) as string[]); const rh = Math.max(...wrapped.map((l) => l.length)) * lh + 2;
      if (y + rh > BOT) { doc.addPage(); y = TOP; if (!head) row(t.head, true); }
      let x = M; doc.setDrawColor(...hex('#c8cdd8')); doc.setLineWidth(0.15);
      wrapped.forEach((ls, i) => { if (head) { doc.setFillColor(...hex('#eef1f7')); doc.rect(x, y, cw[i], rh, 'FD'); } else doc.rect(x, y, cw[i], rh, 'S'); doc.setFont('helvetica', head ? 'bold' : 'normal'); doc.setFontSize(fs); doc.setTextColor(...hex('#1b2233')); ls.forEach((l, k) => doc.text(l, x + 1.2, y + 1 + (k + 1) * lh - 0.4)); x += cw[i]; });
      y += rh;
    };
    row(t.head, true); t.rows.forEach((rw) => row(rw, false)); y += 1;
    if (t.note) text(t.note, 8, { color: '#475066', gap: 2 });
  };

  const chart = (c: ReportChart) => {
    const all = c.series.flatMap((s) => s.pts); if (!all.length) return;
    const ch = 62, lw = 14; ensure(ch + 18 + Math.ceil(c.series.length / 3) * 4); text(c.title, 9.5, { bold: true, gap: 1 });
    const x0p = M + lw, x1p = W - M - 2, y0p = y + 1, y1p = y + ch - 8; const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const xa = Math.min(...xs), xb = Math.max(...xs), tk = niceTicks(Math.min(...ys), Math.max(...ys)), ya = tk[0], yb = tk[tk.length - 1];
    const X = (v: number) => (xb === xa ? (x0p + x1p) / 2 : x0p + ((v - xa) / (xb - xa)) * (x1p - x0p)), Y = (v: number) => y1p - ((v - ya) / (yb - ya || 1)) * (y1p - y0p);
    doc.setLineWidth(0.1); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...hex('#475066'));
    tk.forEach((v) => { doc.setDrawColor(...hex('#d9dde5')); doc.line(x0p, Y(v), x1p, Y(v)); doc.text(pdfSafe(tickLabel(v)), x0p - 1.5, Y(v) + 1, { align: 'right' }); });
    if (ya < 0 && yb > 0) { doc.setDrawColor(...hex('#475066')); doc.line(x0p, Y(0), x1p, Y(0)); }
    const span = xb - xa, st = span > 40 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1; for (let yr = Math.ceil(xa / st) * st; yr <= xb; yr += st) doc.text(String(yr), X(yr), y1p + 4, { align: 'center' });
    c.series.forEach((s, i) => { const col = hex(CHART_COLORS[i % CHART_COLORS.length]); doc.setDrawColor(...col); doc.setFillColor(...col); doc.setLineWidth(0.5); if (s.pts.length === 1) doc.circle(X(s.pts[0][0]), Y(s.pts[0][1]), 0.8, 'F'); else for (let k = 1; k < s.pts.length; k++) doc.line(X(s.pts[k - 1][0]), Y(s.pts[k - 1][1]), X(s.pts[k][0]), Y(s.pts[k][1])); });
    y = y1p + 7; let lx = M;
    c.series.forEach((s, i) => { const label = pdfSafe(s.name); const w = doc.getTextWidth(label) + 9; if (lx + w > W - M) { lx = M; y += 4; } const col = hex(CHART_COLORS[i % CHART_COLORS.length]); doc.setDrawColor(...col); doc.setLineWidth(0.7); doc.line(lx, y - 0.8, lx + 5, y - 0.8); doc.setTextColor(...hex('#1b2233')); doc.setFontSize(8); doc.text(label, lx + 6.5, y); lx += w + 3; });
    y += 3; if (c.note) text(c.note, 7.5, { color: '#475066', gap: 2 }); else y += 1;
  };

  // Title block
  text('MacroVista - a Rudra Labs project', 9, { color: '#475066', gap: 1 });
  text(r.title, 20, { bold: true, color: '#1b2233', gap: 1 }); text(r.subtitle, 11, { color: '#475066', gap: 1 });
  text(`Generated ${date}`, 9, { color: '#475066', gap: 2 }); doc.setDrawColor(...hex('#1f4fd8')); doc.setLineWidth(0.8); doc.line(M, y, W - M, y); y += 2;
  h2('Executive summary'); list(r.summary);
  h2('Objective'); text(r.objective, 9.5); text(`Countries: ${r.countries.join(', ')}`, 9.5, { bold: true });
  for (const s of r.sections) { h2(s.heading); (s.paragraphs ?? []).forEach((p) => text(p, 9.5)); (s.tables ?? []).forEach(table); (s.charts ?? []).forEach(chart); }
  if (r.narrative) { h2('AI-written narrative'); text(`Written by ${r.narrative.model} from the figures in this report only, then checked against them. ${r.narrative.note} Every number in the tables and charts comes from the platform data.`, 8.5, { color: '#b0287a' }); r.narrative.text.split(/\n{2,}/).forEach((p) => text(p, 9.5)); }
  h2('Methodology'); list(r.methodology); h2('Limitations'); list(r.limitations); h2('Data dates'); list(r.dataDates);
  h2('Sources'); list(r.sources.map((s) => (s.url ? `${s.label} - ${s.url}` : s.label)));

  // Page furniture is added last so "Page i of N" knows N.
  const N = doc.getNumberOfPages();
  for (let i = 1; i <= N; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...hex('#475066'));
    if (i > 1) { doc.text(pdfSafe(r.title).slice(0, 90), M, 12); doc.setDrawColor(...hex('#d9dde5')); doc.setLineWidth(0.2); doc.line(M, 14, W - M, 14); }
    doc.setDrawColor(...hex('#d9dde5')); doc.line(M, H - 14, W - M, H - 14);
    doc.text(`MacroVista - a Rudra Labs project - generated ${date} - data: World Bank WDI, WITS`, M, H - 9);
    doc.text(`Page ${i} of ${N}`, W - M, H - 9, { align: 'right' });
  }
  return doc;
}
export async function reportPdfBytes(r: Report, opts?: { compress?: boolean }): Promise<ArrayBuffer> { return (await buildPdf(r, opts)).output('arraybuffer'); }
