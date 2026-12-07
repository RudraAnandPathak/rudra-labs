import { buildReport, reportCsv, type ReportInput } from "./model";
import { toCsv } from "./csv";
import { buildPdf, type Fonts } from "./pdf";
import { buildDocx } from "./docx";

export type ReportFormat = "pdf" | "docx" | "csv";
export const REPORT_MIME: Record<ReportFormat, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", csv: "text/csv;charset=utf-8" };

export async function loadFonts(): Promise<Fonts> {
  const get = async (n: string) => { const r = await fetch(`/fonts/${n}`); if (!r.ok) throw new Error("The report font could not be loaded."); return new Uint8Array(await r.arrayBuffer()); };
  const [regular, bold] = await Promise.all([get("plex-sans-400.woff"), get("plex-sans-600.woff")]);
  return { regular, bold };
}
export async function makeReport(format: ReportFormat, input: ReportInput, fonts?: Fonts): Promise<Uint8Array> {
  if (format === "csv") return new TextEncoder().encode(toCsv(reportCsv(input)));
  const model = buildReport(input);
  return format === "docx" ? buildDocx(model) : buildPdf(model, fonts ?? (await loadFonts()));
}
export { buildReport };
