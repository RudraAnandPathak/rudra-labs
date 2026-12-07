import { readFileSync } from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";
import { readDocument } from "../lib/extract/read";
import { analyseDocument } from "../lib/core/rules";

async function main() {
  const file = process.argv[2];
  const bytes = new Uint8Array(readFileSync(file));
  const doc = await readDocument(file, bytes, { pdfjs: pdfjs as any, docxToText: async (b) => (await mammoth.extractRawText({ buffer: Buffer.from(b) })).value });
  const a = analyseDocument(doc, file, new Date("2026-12-02T10:00:00+05:30"));
  console.log("PAGES", doc.pages.length, "CHARS", a.doc.chars);
  for (const f of Object.values(a.fields)) { console.log(`\n## ${f.label} (${f.entries.length})`); for (const e of f.entries) console.log(`  - [p${e.evidence[0]?.page}${e.evidence[0]?.section ? " §" + e.evidence[0].section : ""}] ${e.text.slice(0, 150)}${e.amount ? " ₹" + e.amount : ""}${e.pct ? " " + e.pct + "%" : ""}${e.iso ? " " + e.dateKind + "@" + e.iso : ""}`); }
  console.log("\n## REQUIREMENTS"); for (const r of a.requirements) console.log(`  - ${r.kind}/${r.label} ${r.strength} amt=${r.amount} yrs=${r.years} lb=${r.lookback} basis=${r.basis} opts=${JSON.stringify(r.options)}`);
  console.log("\n## RISKS"); for (const r of a.risks) console.log(`  - ${r.severity} ${r.title}`);
  console.log("\n## WARNINGS", a.warnings);
}
main();
