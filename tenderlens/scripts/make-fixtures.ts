import { writeFileSync, mkdirSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { CONSULTANCY_RFP, INJECTION_TENDER, NOT_A_TENDER, SUPPLY_TENDER, WORKS_TENDER } from "./fixture-texts";

const OUT = "fixtures";
mkdirSync(OUT, { recursive: true });

async function pdf(text: string, file: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const pageText of text.split("\f")) {
    let page = doc.addPage([595, 842]); let y = 800;
    const newPage = () => { page = doc.addPage([595, 842]); y = 800; };
    for (const raw of pageText.trim().split("\n")) {
      const isHead = /^(?:\d+\.\s+)?[A-Z][A-Z &/,()-]{5,}$/.test(raw.trim());
      const f = isHead ? bold : font; const size = isHead ? 12 : 10;
      if (!raw.trim()) { y -= 8; continue; }
      const words = raw.split(" "); let line = "";
      const flush = () => { if (y < 60) newPage(); page.drawText(line, { x: 50, y, size, font: f, color: rgb(0, 0, 0) }); y -= size + 4; line = ""; };
      for (const w of words) { if (f.widthOfTextAtSize(`${line} ${w}`.trim(), size) > 495) flush(); line = `${line} ${w}`.trim(); }
      if (line) flush();
    }
  }
  writeFileSync(`${OUT}/${file}`, await doc.save());
}

async function docx(text: string, file: string) {
  const children: Paragraph[] = [];
  for (const raw of text.replace(/\f/g, "\n").split("\n")) {
    const t = raw.trim(); if (!t) continue;
    const head = /^(?:\d+\.\s+)?[A-Z][A-Z &/,()-]{5,}$/.test(t);
    children.push(new Paragraph({ heading: head ? HeadingLevel.HEADING_2 : undefined, children: [new TextRun({ text: t, bold: head })] }));
  }
  writeFileSync(`${OUT}/${file}`, await Packer.toBuffer(new Document({ sections: [{ children }] })));
}

async function main() {
  await pdf(WORKS_TENDER, "works-tender-road-resurfacing.pdf");
  await docx(SUPPLY_TENDER, "supply-tender-laptops.docx");
  writeFileSync(`${OUT}/consultancy-rfp-data-platform.txt`, CONSULTANCY_RFP);
  writeFileSync(`${OUT}/injection-test.txt`, INJECTION_TENDER);
  writeFileSync(`${OUT}/not-a-tender.txt`, NOT_A_TENDER);
  // A PDF with no text layer: only drawn shapes, like a scan.
  const blank = await PDFDocument.create(); const p = blank.addPage([595, 842]);
  for (let i = 0; i < 30; i++) p.drawRectangle({ x: 50, y: 780 - i * 22, width: 400 - (i % 5) * 30, height: 8, color: rgb(0.2, 0.2, 0.2) });
  writeFileSync(`${OUT}/scanned-image-only.pdf`, await blank.save());
  writeFileSync(`${OUT}/fake.pdf`, "this is plain text pretending to be a pdf");
  console.log("fixtures written to", OUT);
}
main();
