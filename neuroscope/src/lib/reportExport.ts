import { inlineText, refLine, type Block, type Report } from "./report";
import { download } from "./format";

/** jsPDF's built-in fonts cover Latin-1 only; transliterate what we can and mark the rest. DOCX has no such limit. */
export function pdfSafe(s: string): string {
  const map: Record<string, string> = { "–": "-", "—": "-", "‘": "'", "’": "'", "“": '"', "”": '"', "…": "...", "≥": ">=", "≤": "<=", "→": "->", "←": "<-", "↔": "<->", "−": "-", "•": "*", "′": "'", "∼": "~", "≈": "~", "μ": "u", "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "Δ": "Delta", "λ": "lambda", "σ": "sigma", "π": "pi", "Ω": "Ohm", "ω": "omega", "∞": "inf", "≠": "!=", "√": "sqrt", "ℏ": "hbar" };
  let out = "";
  for (const ch of s.normalize("NFC")) {
    if (map[ch] !== undefined) out += map[ch];
    else { const c = ch.codePointAt(0)!; if (c < 32 && ch !== "\n") out += " "; else if (c <= 255) out += ch; else { const d = ch.normalize("NFD").replace(/[̀-ͯ]/g, ""); out += d.codePointAt(0)! <= 255 && d.length === 1 ? d : "?"; } }
  }
  return out;
}

export async function exportPdf(r: Report, filename = "neuroscope-report.pdf"): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 56, CW = W - M * 2; let y = M;
  const need = (h: number) => { if (y + h > H - M - 14) { doc.addPage(); y = M; } };
  const text = (t: string, size: number, o: { bold?: boolean; italic?: boolean; color?: [number, number, number]; indent?: number; gap?: number; link?: string } = {}) => {
    doc.setFont("helvetica", o.bold ? "bold" : o.italic ? "italic" : "normal"); doc.setFontSize(size); doc.setTextColor(...(o.color ?? [30, 34, 60]));
    const x = M + (o.indent ?? 0); const lines = doc.splitTextToSize(pdfSafe(t), CW - (o.indent ?? 0)) as string[]; const lh = size * 1.35;
    for (const l of lines) { need(lh); if (o.link) doc.textWithLink(l, x, y + size, { url: o.link }); else doc.text(l, x, y + size); y += lh; }
    y += o.gap ?? 4;
  };
  doc.setProperties({ title: pdfSafe(r.title), author: pdfSafe(r.author || "NeuroScope"), subject: "Sourced research report", creator: "NeuroScope (Rudra Labs)" });
  doc.setFillColor(91, 62, 230); doc.rect(0, 0, W, 6, "F");
  text(r.title, 22, { bold: true, color: [20, 20, 50], gap: 6 }); if (r.author) text(r.author, 11, { color: [90, 98, 144] });
  text(`Generated ${r.generated.slice(0, 10)} with NeuroScope. Index built ${r.indexBuilt}. Abstract-level evidence only.`, 9, { italic: true, color: [90, 98, 144], gap: 12 });
  const block = (b: Block) => {
    if (b.t === "p") text(inlineText(b.inl), 10.5, { gap: 6 });
    else if (b.t === "quote") { const start = y; text(`${b.label}: "${b.text}" [${b.cite}]`, 10, { italic: true, indent: 14, color: [60, 66, 110], gap: 6 }); doc.setDrawColor(139, 92, 246); doc.setLineWidth(1.5); doc.line(M + 4, start + 2, M + 4, y - 6); }
    else if (b.t === "ul") b.items.forEach(i => text("* " + inlineText(i), 10.5, { indent: 10, gap: 3 }));
    else if (b.t === "note") text(b.text, 9, { italic: true, color: [110, 116, 150], gap: 8 });
    else {
      const cw = [22, CW * 0.38, CW * 0.2, 34, CW * 0.17, 50]; const sum = cw.reduce((a, c) => a + c, 0); const sc = CW / sum; const widths = cw.map(c => c * sc);
      const row = (cells: string[], head: boolean) => { doc.setFont("helvetica", head ? "bold" : "normal"); doc.setFontSize(9);
        const wrapped = cells.map((c, i) => doc.splitTextToSize(pdfSafe(c), widths[i] - 6) as string[]); const rh = Math.max(...wrapped.map(w => w.length)) * 11.5 + 6; need(rh);
        if (head) { doc.setFillColor(236, 233, 252); doc.rect(M, y, CW, rh, "F"); } let x = M; wrapped.forEach((w, i) => { doc.setTextColor(30, 34, 60); doc.text(w, x + 3, y + 11); x += widths[i]; }); doc.setDrawColor(210, 212, 230); doc.setLineWidth(0.5); doc.line(M, y + rh, M + CW, y + rh); y += rh; };
      row(b.head, true); b.rows.forEach(c => row(c, false)); y += 8;
    }
  };
  for (const s of r.sections) { need(40); text(s.heading, 14, { bold: true, color: [60, 40, 160], gap: 6 }); s.blocks.forEach(block); y += 4; }
  need(40); text("References", 14, { bold: true, color: [60, 40, 160], gap: 6 });
  r.references.forEach(ref => text(refLine(ref), 9.5, { indent: 0, gap: 4, link: ref.doi ? `https://doi.org/${ref.doi}` : ref.url ?? undefined }));
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(120, 126, 160); doc.text(`NeuroScope · ${pdfSafe(r.title).slice(0, 70)}`, M, H - 28); doc.text(`Page ${i} of ${n}`, W - M, H - 28, { align: "right" }); }
  download(filename, doc.output("blob"), "application/pdf");
}

export async function exportDocx(r: Report, filename = "neuroscope-report.docx"): Promise<void> {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ExternalHyperlink, Footer, PageNumber, AlignmentType, BorderStyle } = d;
  const runs = (t: string, o: { italics?: boolean; bold?: boolean; color?: string; size?: number } = {}) => new TextRun({ text: t, ...o });
  const para = (children: InstanceType<typeof TextRun>[], extra: Record<string, unknown> = {}) => new Paragraph({ children, spacing: { after: 120, line: 300 }, ...extra });
  const blockToDocx = (b: Block): (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] => {
    if (b.t === "p") return [para([runs(inlineText(b.inl))])];
    if (b.t === "quote") return [new Paragraph({ children: [runs(`${b.label}: “${b.text}” [${b.cite}]`, { italics: true, color: "3C426E" })], indent: { left: 360 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: "8B5CF6", space: 8 } }, spacing: { after: 140, line: 290 } })];
    if (b.t === "ul") return b.items.map(i => new Paragraph({ children: [runs(inlineText(i))], bullet: { level: 0 }, spacing: { after: 60 } }));
    if (b.t === "note") return [para([runs(b.text, { italics: true, color: "6E7496", size: 18 })])];
    const mk = (cells: string[], head: boolean) => new TableRow({ tableHeader: head, children: cells.map(c => new TableCell({ children: [new Paragraph({ children: [runs(c, { bold: head, size: 18 })] })], shading: head ? { fill: "ECE9FC" } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 } })) });
    return [new Table({ rows: [mk(b.head, true), ...b.rows.map(r2 => mk(r2, false))], width: { size: 100, type: WidthType.PERCENTAGE } }), para([runs("")])];
  };
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [
    new Paragraph({ children: [runs(r.title, { bold: true, size: 44, color: "14143A" })], heading: HeadingLevel.TITLE, spacing: { after: 120 } }),
    ...(r.author ? [para([runs(r.author, { color: "5A6290" })])] : []),
    para([runs(`Generated ${r.generated.slice(0, 10)} with NeuroScope. Index built ${r.indexBuilt}. Abstract-level evidence only.`, { italics: true, color: "5A6290", size: 18 })]),
  ];
  for (const s of r.sections) { children.push(new Paragraph({ children: [runs(s.heading, { bold: true, color: "3C28A0" })], heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 } })); s.blocks.forEach(b => children.push(...blockToDocx(b))); }
  children.push(new Paragraph({ children: [runs("References", { bold: true, color: "3C28A0" })], heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 } }));
  for (const ref of r.references) { const link = ref.doi ? `https://doi.org/${ref.doi}` : ref.url; const base = `[${ref.n}] ${ref.authors} (${ref.year}). ${ref.title}.${ref.venue ? " " + ref.venue + "." : ""} `;
    children.push(new Paragraph({ children: link ? [runs(base), new ExternalHyperlink({ link, children: [new TextRun({ text: link, style: "Hyperlink", color: "2563EB" })] })] : [runs(base)], spacing: { after: 100 } })); }
  const doc = new Document({ creator: "NeuroScope (Rudra Labs)", title: r.title, description: "Sourced research report generated by NeuroScope", styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ properties: {}, footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ["NeuroScope · Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], size: 16, color: "787EA0" })] })] }) }, children }] });
  download(filename, await Packer.toBlob(doc), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
}
