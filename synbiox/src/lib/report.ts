// Report model and exporters (PDF via jsPDF, DOCX via docx, CSV, BibTeX). Runs in the browser.
import type { Publication } from "./types";

export type Block =
  | { type: "p"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "note"; text: string }
  | { type: "ai"; text: string };

export interface ReportSection { heading: string; blocks: Block[] }
export interface ReportModel {
  title: string;
  subtitle?: string;
  author?: string;
  createdAt: string;
  sections: ReportSection[];
  references: Publication[];
}

export function downloadBlob(filename: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function downloadText(filename: string, text: string, type = "text/plain") {
  downloadBlob(filename, new Blob([text], { type: `${type};charset=utf-8` }));
}

export function citation(p: Publication): string {
  const authors = p.authors.length > 6 ? `${p.authors.slice(0, 6).join(", ")}, et al.` : p.authors.join(", ") || p.authorString;
  const ids = [p.doi ? `doi:${p.doi}` : "", p.pmid ? `PMID: ${p.pmid}` : ""].filter(Boolean).join(". ");
  return `${authors}. ${p.title.replace(/\.$/, "")}. ${p.journal ?? p.sourceLabel}${p.pubYear ? `. ${p.pubYear}` : ""}.${ids ? ` ${ids}.` : ""}${p.source === "PPR" ? " [Preprint, not peer reviewed]" : ""}`;
}

function csvCell(v: unknown) {
  const s = v === undefined || v === null ? "" : String(v);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(pubs: Publication[]): string {
  const head = ["id", "title", "authors", "journal", "year", "publication_date", "doi", "pmid", "pmcid", "source", "publication_types", "open_access", "cited_by", "url"];
  const rows = pubs.map((p) => [p.id, p.title, p.authors.join("; "), p.journal, p.pubYear, p.pubDate, p.doi, p.pmid, p.pmcid, p.sourceLabel, p.pubTypes.join("; "), p.isOpenAccess ? "yes" : "no", p.citedByCount, p.url]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function tableToCsv(head: string[], rows: string[][]): string {
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function toBibtex(pubs: Publication[]): string {
  return pubs
    .map((p, i) => {
      const firstAuthor = (p.authors[0] ?? "anon").split(" ")[0].replace(/[^A-Za-z]/g, "") || "anon";
      const key = `${firstAuthor}${p.pubYear ?? ""}_${i + 1}`;
      const esc = (s?: string) => (s ?? "").replace(/[{}]/g, "");
      const fields = [
        `  title = {${esc(p.title)}}`,
        `  author = {${esc(p.authors.join(" and "))}}`,
        p.journal ? `  journal = {${esc(p.journal)}}` : "",
        p.pubYear ? `  year = {${p.pubYear}}` : "",
        p.doi ? `  doi = {${p.doi}}` : "",
        p.pmid ? `  pmid = {${p.pmid}}` : "",
        `  url = {${p.url}}`,
      ].filter(Boolean);
      return `@${p.source === "PPR" ? "unpublished" : "article"}{${key},\n${fields.join(",\n")}\n}`;
    })
    .join("\n\n");
}

// ---------------- PDF ----------------

/** jsPDF's built-in fonts only cover WinAnsi; map common scientific characters to safe equivalents. */
export function pdfSafe(s: string): string {
  const map: Record<string, string> = {
    "–": "-", "—": "-", "−": "-", "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "≠": "!=", "×": "x", "·": ".", "•": "-",
    "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "κ": "kappa", "λ": "lambda", "μ": "u", "µ": "u", "σ": "sigma", "τ": "tau", "Δ": "Delta",
    "‘": "'", "’": "'", "“": '"', "”": '"', "…": "...", "′": "'", "″": '"', "⁺": "+", "⁻": "-", "²": "2", "³": "3", "₂": "2", "₃": "3", "₅": "5", "₀": "0", "Å": "A",
  };
  return s.replace(/[^\x00-\xFF]/g, (c) => map[c] ?? "?");
}

export async function exportPdf(m: ReportModel, filename: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 54;
  const CW = W - M * 2;
  let y = 0;

  const header = () => {
    doc.setFillColor(8, 13, 27);
    doc.rect(0, 0, W, 40, "F");
    doc.setFillColor(0, 213, 255);
    doc.rect(0, 40, W, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(244, 247, 252);
    doc.text("SynBio", M, 25);
    doc.setTextColor(0, 213, 255);
    doc.text("X", M + doc.getTextWidth("SynBio"), 25);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(135, 147, 168);
    doc.text("Where Science Connects", W - M, 25, { align: "right" });
    y = 70;
  };
  const ensure = (h: number) => {
    if (y + h > H - 56) {
      doc.addPage();
      header();
    }
  };
  const para = (text: string, opts: { size?: number; style?: "normal" | "bold" | "italic"; color?: [number, number, number]; indent?: number; gap?: number } = {}) => {
    const size = opts.size ?? 10.5;
    doc.setFont("helvetica", opts.style ?? "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? [30, 38, 56]));
    const lines = doc.splitTextToSize(pdfSafe(text), CW - (opts.indent ?? 0)) as string[];
    const lh = size * 1.42;
    for (const line of lines) {
      ensure(lh);
      doc.text(line, M + (opts.indent ?? 0), y);
      y += lh;
    }
    y += opts.gap ?? 6;
  };

  header();
  y = 110;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(8, 13, 27);
  for (const line of doc.splitTextToSize(pdfSafe(m.title), CW) as string[]) {
    doc.text(line, M, y);
    y += 27;
  }
  if (m.subtitle) para(m.subtitle, { size: 12, color: [80, 92, 115], gap: 4 });
  para(`Generated ${new Date(m.createdAt).toLocaleString("en-GB")} with SynBioX${m.author ? ` for ${m.author}` : ""}.`, { size: 9, color: [120, 130, 150], gap: 18 });

  for (const s of m.sections) {
    ensure(40);
    doc.setDrawColor(0, 213, 255);
    doc.setLineWidth(1.2);
    doc.line(M, y - 4, M + 28, y - 4);
    y += 10;
    para(s.heading, { size: 14, style: "bold", color: [8, 13, 27], gap: 4 });
    for (const b of s.blocks) {
      if (b.type === "p") para(b.text);
      else if (b.type === "note") para(b.text, { size: 8.5, style: "italic", color: [110, 120, 140] });
      else if (b.type === "ai") {
        ensure(20);
        para("AI-generated (Google Gemini). Verify against the original publications.", { size: 8, style: "bold", color: [134, 93, 255], gap: 2 });
        para(b.text, { indent: 8 });
      } else if (b.type === "bullets") {
        for (const it of b.items) {
          ensure(14);
          doc.setFillColor(0, 160, 200);
          doc.circle(M + 4, y - 3.5, 1.6, "F");
          para(it, { indent: 14, gap: 2 });
        }
        y += 4;
      } else if (b.type === "table") {
        // Column widths proportional to typical content length, so title columns get more room.
        const weights = b.head.map((h, i) => {
          const lens = [h, ...b.rows.map((r) => r[i] ?? "")].map((t) => Math.min(60, t.length));
          return Math.max(4, lens.reduce((a, x) => a + x, 0) / lens.length);
        });
        const total = weights.reduce((a, x) => a + x, 0);
        const widths = weights.map((x) => (x / total) * CW);
        const xs = widths.map((_, i) => M + widths.slice(0, i).reduce((a, x) => a + x, 0));
        const drawRow = (cells: string[], bold: boolean) => {
          doc.setFont("helvetica", bold ? "bold" : "normal");
          doc.setFontSize(8.5);
          const wrapped = cells.map((c, i) => doc.splitTextToSize(pdfSafe(c ?? ""), widths[i] - 8) as string[]);
          const h = Math.max(...wrapped.map((w) => w.length)) * 11 + 8;
          ensure(h);
          if (bold) {
            doc.setFillColor(236, 243, 252);
            doc.rect(M, y - 10, CW, h, "F");
          }
          doc.setTextColor(30, 38, 56);
          wrapped.forEach((w, i) => w.forEach((line, j) => doc.text(line, xs[i] + 4, y + j * 11)));
          doc.setDrawColor(210, 218, 230);
          doc.setLineWidth(0.4);
          doc.line(M, y + h - 10, M + CW, y + h - 10);
          y += h;
        };
        drawRow(b.head, true);
        b.rows.forEach((r) => drawRow(r, false));
        y += 8;
      }
    }
    y += 8;
  }

  if (m.references.length) {
    ensure(40);
    para("References", { size: 14, style: "bold", color: [8, 13, 27] });
    m.references.forEach((p, i) => para(`[${i + 1}] ${citation(p)} ${p.url}`, { size: 9, gap: 4 }));
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(135, 147, 168);
    doc.text("SynBioX by Rudra Labs. For education and research; not medical advice.", M, H - 28);
    doc.text(`${i} / ${pages}`, W - M, H - 28, { align: "right" });
  }
  doc.save(filename);
}

// ---------------- DOCX ----------------

export async function exportDocx(m: ReportModel, filename: string) {
  const d = await import("docx");
  const { AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, ShadingType } = d;
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: m.title, bold: true, size: 44, color: "080D1B" })] }));
  if (m.subtitle) children.push(new Paragraph({ children: [new TextRun({ text: m.subtitle, size: 24, color: "505C73" })] }));
  children.push(new Paragraph({ spacing: { after: 300 }, children: [new TextRun({ text: `Generated ${new Date(m.createdAt).toLocaleString("en-GB")} with SynBioX${m.author ? ` for ${m.author}` : ""}.`, size: 18, color: "7A8496" })] }));

  for (const s of m.sections) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 }, border: { top: { style: BorderStyle.SINGLE, size: 12, color: "00D5FF", space: 6 } }, children: [new TextRun({ text: s.heading, color: "080D1B", bold: true })] }));
    for (const b of s.blocks) {
      if (b.type === "p") children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: b.text, size: 22 })] }));
      else if (b.type === "note") children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: b.text, italics: true, size: 18, color: "6E788C" })] }));
      else if (b.type === "ai") {
        children.push(new Paragraph({ children: [new TextRun({ text: "AI-generated (Google Gemini). Verify against the original publications.", bold: true, size: 16, color: "865DFF" })] }));
        children.push(new Paragraph({ spacing: { after: 160 }, border: { left: { style: BorderStyle.SINGLE, size: 18, color: "865DFF", space: 8 } }, children: [new TextRun({ text: b.text, size: 22 })] }));
      } else if (b.type === "bullets") b.items.forEach((it) => children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: it, size: 22 })] })));
      else if (b.type === "table") {
        const cell = (t: string, head: boolean) =>
          new TableCell({
            shading: head ? { type: ShadingType.CLEAR, color: "auto", fill: "ECF3FC" } : undefined,
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: [new Paragraph({ children: [new TextRun({ text: t ?? "", bold: head, size: 18 })] })],
          });
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({ tableHeader: true, children: b.head.map((h) => cell(h, true)) }), ...b.rows.map((r) => new TableRow({ children: r.map((c) => cell(c, false)) }))],
          }),
        );
        children.push(new Paragraph({ text: "" }));
      }
    }
  }
  if (m.references.length) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 }, children: [new TextRun({ text: "References", bold: true, color: "080D1B" })] }));
    m.references.forEach((p, i) => children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: `[${i + 1}] ${citation(p)} `, size: 19 }), new TextRun({ text: p.url, size: 19, color: "0A87BF" })] })));
  }
  const doc = new Document({
    creator: "SynBioX (Rudra Labs)",
    title: m.title,
    styles: { default: { document: { run: { font: "Calibri" } } } },
    sections: [
      {
        headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "SynBio", bold: true, color: "080D1B", size: 18 }), new TextRun({ text: "X", bold: true, color: "00A8CC", size: 18 }), new TextRun({ text: "   Where Science Connects", color: "8793A8", size: 16 })] })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun({ text: "SynBioX by Rudra Labs. For education and research; not medical advice.", color: "8793A8", size: 16 })] })] }) },
        children,
      },
    ],
  });
  downloadBlob(filename, await Packer.toBlob(doc));
}
