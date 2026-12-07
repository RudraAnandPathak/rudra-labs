export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "n/a" : n.toLocaleString("en-US"));
export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
export function compact(n: number): string { return n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + "k" : String(n); }
export function doiUrl(doi: string | null): string | null { return doi ? `https://doi.org/${doi}` : null; }
export function authorLine(a: string[], n: number, max = 4): string {
  if (!a.length) return "Authors not listed";
  const shown = a.slice(0, max); const extra = Math.max(n, a.length) - shown.length;
  return shown.join(", ") + (extra > 0 ? ` and ${extra} more` : "");
}
export function slug(s: string): string { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
export function download(name: string, content: string | Blob, type = "text/plain"): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function esc(s: string): string { return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }
