export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const fmtWhen = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now"; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400); return d < 30 ? `${d} day${d === 1 ? "" : "s"} ago` : fmtWhen(iso).split(",")[0];
}
export const kindLabel = { pdf: "PDF", docx: "DOCX", txt: "TXT" } as const;
export const SAMPLES = [
  { file: "works-tender-road-resurfacing.pdf", label: "Works tender (PDF)", note: "Road resurfacing, 3 pages" },
  { file: "supply-tender-laptops.docx", label: "Supply tender (DOCX)", note: "Laptops, dates already passed" },
  { file: "consultancy-rfp-data-platform.txt", label: "Consultancy RFP (TXT)", note: "Data platform design" },
] as const;
export async function loadSample(file: string): Promise<File> {
  const res = await fetch(`/samples/${file}`);
  if (!res.ok) throw new Error("The sample file could not be loaded.");
  return new File([await res.blob()], file);
}
