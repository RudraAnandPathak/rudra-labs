import { jsPDF } from "jspdf";
import type { Report } from "./report";
import { fmt, fmtDate } from "./format";

/** jsPDF's built-in Helvetica only covers WinAnsi; map common symbols outside it. */
export function pdfSafe(s: string): string {
  return s.replace(/\u2212/g, "-").replace(/\u2265/g, ">=").replace(/\u2264/g, "<=").replace(/\u2082/g, "2").replace(/\u00b3/g, "3")
    .replace(/[^\x00-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, "?");
}

/** Render a Report to a PDF (A4, standard Helvetica). Charts are passed in as JPEG or PNG data URLs keyed by indicator id. */
export function reportPdf(r: Report, name: (iso: string) => string, charts: Record<string, string | null>): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 16, CW = W - 2 * M, H = 297;
  let y = M;
  const ensure = (h: number) => { if (y + h > H - 16) { doc.addPage(); y = M; } };
  const text = (s: string, size = 10, opts: { bold?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...(opts.color ?? [20, 28, 40]));
    const lines = doc.splitTextToSize(pdfSafe(s), CW) as string[];
    for (const ln of lines) { ensure(size * 0.45); doc.text(ln, M, y); y += size * 0.45; }
    y += opts.gap ?? 1.5;
  };
  const rule = () => { ensure(4); doc.setDrawColor(200, 208, 220); doc.line(M, y, W - M, y); y += 4; };

  // Header band
  doc.setFillColor(7, 12, 22); doc.rect(0, 0, W, 28, "F");
  doc.setFillColor(61, 139, 255); doc.rect(0, 28, W, 1.2, "F");
  doc.setTextColor(242, 245, 250); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text("AegisGrid", M, 13);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(160, 172, 190);
  doc.text("Global Infrastructure & Critical Systems Intelligence · Rudra Labs", M, 19);
  doc.text(pdfSafe(`Generated ${fmtDate(r.generated)} · Period ${r.spec.start}–${r.spec.end}`), M, 24);
  y = 40;

  text(r.title, 16, { bold: true, gap: 3 });
  text("Summary", 11, { bold: true, color: [31, 79, 153] });
  for (const s of r.summary) text(s, 9.5);
  rule();

  for (const i of r.indicators) {
    ensure(charts[i.id] ? 95 : 30); // keep the heading with its chart
    text(i.title, 12, { bold: true, gap: 0.5 });
    text(`${i.unit} · ${i.provider}`, 8, { color: [110, 120, 136], gap: 2 });
    const img = charts[i.id];
    if (img) { ensure(70); doc.addImage(img, img.startsWith("data:image/png") ? "PNG" : "JPEG", M, y, CW, 64, undefined, "FAST"); y += 67; }
    // Comparison table
    const cols = [CW * 0.34, CW * 0.22, CW * 0.22, CW * 0.22];
    const head = ["Country", `First in period`, `Latest in period`, "Change"];
    ensure(8);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(90, 100, 116);
    let x = M; head.forEach((h, k) => { doc.text(h, x + (k ? cols[k] - 2 : 0), y, { align: k ? "right" : "left" }); x += cols[k]; });
    y += 1.5; doc.setDrawColor(200, 208, 220); doc.line(M, y, W - M, y); y += 4;
    doc.setFont("helvetica", "normal"); doc.setTextColor(20, 28, 40);
    for (const iso of r.spec.countries) {
      ensure(5);
      const c = i.cells[iso];
      const vals = [name(iso), c.start ? `${fmt(c.start[1])} (${c.start[0]})` : "no data", c.end ? `${fmt(c.end[1])} (${c.end[0]})` : "no data", c.change === null ? "—" : `${c.change >= 0 ? "+" : "-"}${fmt(Math.abs(c.change))}`];
      x = M; vals.forEach((v, k) => { doc.text(pdfSafe(String(v)).slice(0, 40), x + (k ? cols[k] - 2 : 0), y, { align: k ? "right" : "left" }); x += cols[k]; });
      y += 4.6;
    }
    y += 1.5;
    text("Observations (computed from the data)", 9, { bold: true, color: [31, 79, 153], gap: 0.5 });
    for (const o of i.observations) text(`• ${o}`, 8.8);
    if (i.limitations.length) text(`Limitations: ${i.limitations.join(" ")}`, 7.8, { color: [110, 120, 136] });
    rule();
  }

  text("Sources", 11, { bold: true, color: [31, 79, 153] });
  for (const s of r.sources) text(`${s.provider} – ${s.title}. ${s.url} (collected ${fmtDate(s.collected)})`, 8.2);
  y += 2;
  text("Methodology", 11, { bold: true, color: [31, 79, 153] });
  for (const m of r.methodology) text(`• ${m}`, 8.5);
  y += 2;
  text("Limitations", 11, { bold: true, color: [31, 79, 153] });
  for (const l of r.limitations) text(`• ${l}`, 8.5);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); doc.setFontSize(7.5); doc.setTextColor(130, 140, 156);
    doc.text(`AegisGrid report · page ${p} of ${pages}`, M, H - 8);
    doc.text("Public open data. Not an official statistic.", W - M, H - 8, { align: "right" });
  }
  return doc;
}
