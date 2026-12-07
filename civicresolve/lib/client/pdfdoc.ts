"use client";
import type { ReportDoc } from "../engine/reportdoc";
import { Report, loadFonts } from "../report/pdf";

/** Renders a format-neutral ReportDoc to PDF bytes in the browser. Nothing is uploaded. */
export async function renderPdf(doc: ReportDoc, lang: "en" | "hi"): Promise<Uint8Array> {
  const r = await Report.create(await loadFonts(), doc.title, doc.footer);
  r.header(doc.title, doc.subtitle, doc.meta);
  for (const b of doc.blocks) {
    if (b.t === "h2") r.h2(b.text);
    else if (b.t === "p") r.text(b.text);
    else if (b.t === "bullets") r.bullets(b.items);
    else if (b.t === "kv") r.kv(b.rows);
    else if (b.t === "notice") r.notice(b.text, b.title);
    else if (b.t === "table") r.table(b.head, b.rows, b.widths);
    else if (b.t === "checks") r.bullets(b.items.map((i) => `${i.checked ? "[x]" : "[  ]"}  ${i.text}`));
  }
  if (doc.sources.length) { r.h2(lang === "hi" ? "स्रोत" : "Sources"); r.bullets(doc.sources); }
  return r.save();
}
