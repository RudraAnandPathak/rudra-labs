/** Map helpers that do not depend on MapLibre, so pages can import them without pulling in the map bundle. */
export const NIGHT_LIGHTS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png";

/** Build a popup DOM element from plain text rows (never injects HTML). */
export function popupEl(title: string, rows: [string, string | number | null | undefined][], href?: { label: string; url: string }): HTMLElement {
  const root = document.createElement("div");
  root.style.minWidth = "180px";
  const h = document.createElement("div");
  h.textContent = title;
  h.style.cssText = "font-weight:600;font-size:13px;margin-bottom:4px;color:#f2f5fa";
  root.appendChild(h);
  for (const [k, v] of rows) {
    if (v === null || v === undefined || v === "") continue;
    const r = document.createElement("div");
    r.style.cssText = "display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#c3ccd9";
    const a = document.createElement("span"); a.textContent = k; a.style.color = "#8592a6";
    const b = document.createElement("span"); b.textContent = String(v); b.style.fontFamily = "Geist Mono Variable, monospace";
    r.append(a, b); root.appendChild(r);
  }
  if (href && /^https:\/\//.test(href.url)) {
    const l = document.createElement("a"); l.href = href.url; l.target = "_blank"; l.rel = "noopener noreferrer"; l.textContent = href.label;
    l.style.cssText = "display:inline-block;margin-top:6px;font-size:11px;color:#6aa9ff"; root.appendChild(l);
  }
  return root;
}
