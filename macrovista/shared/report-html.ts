/** Print-friendly HTML export of a Report: one self-contained file, inline CSS and inline SVG charts, no scripts, no external requests. */
import type { Report, ReportChart } from './report';

export const CHART_COLORS = ['#1f4fd8', '#d9730d', '#0f8b8d', '#b0287a', '#6f8a10', '#5b6b8c'];
export const esc = (s: unknown) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Round tick values covering [lo, hi]. */
export function niceTicks(lo: number, hi: number, n = 5): number[] {
  if (!(isFinite(lo) && isFinite(hi))) return [0, 1];
  if (lo === hi) { const d = Math.abs(lo) || 1; lo -= d / 2; hi += d / 2; }
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw)), r = raw / mag;
  const step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  const out: number[] = []; for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.5; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}
export const tickLabel = (v: number) => { const a = Math.abs(v); if (a >= 1e12) return `${+(v / 1e12).toFixed(2)}T`; if (a >= 1e9) return `${+(v / 1e9).toFixed(2)}B`; if (a >= 1e6) return `${+(v / 1e6).toFixed(2)}M`; if (a >= 1e4) return `${+(v / 1e3).toFixed(1)}k`; return String(+v.toFixed(2)); };

export function chartSvg(c: ReportChart, w = 640, h = 300): string {
  const all = c.series.flatMap((s) => s.pts); if (!all.length) return '';
  const L = 58, R = 12, T = 12, B = 46; const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), tk = niceTicks(Math.min(...ys), Math.max(...ys)); const y0 = tk[0], y1 = tk[tk.length - 1];
  const X = (v: number) => L + (x1 === x0 ? (w - L - R) / 2 : ((v - x0) / (x1 - x0)) * (w - L - R)); const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0 || 1)) * (h - T - B);
  const grid = tk.map((v) => `<line x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#d9dde5" stroke-width="1"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#475066">${esc(tickLabel(v))}</text>`).join('');
  const span = x1 - x0, step = span > 40 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1; const yrs: number[] = []; for (let y = Math.ceil(x0 / step) * step; y <= x1; y += step) yrs.push(y); if (!yrs.length) yrs.push(x0);
  const xl = yrs.map((y) => `<text x="${X(y).toFixed(1)}" y="${h - B + 16}" text-anchor="middle" font-size="11" fill="#475066">${y}</text>`).join('');
  const lines = c.series.map((s, i) => { const col = CHART_COLORS[i % CHART_COLORS.length]; return s.pts.length === 1 ? `<circle cx="${X(s.pts[0][0]).toFixed(1)}" cy="${Y(s.pts[0][1]).toFixed(1)}" r="3.5" fill="${col}"/>` : `<polyline fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" points="${s.pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>`; }).join('');
  const zero = y0 < 0 && y1 > 0 ? `<line x1="${L}" x2="${w - R}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="#475066" stroke-width="1"/>` : '';
  const leg = c.series.map((s, i) => `<span class="lg"><i style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></i>${esc(s.name)}</span>`).join('');
  return `<figure class="chart"><figcaption>${esc(c.title)}</figcaption><svg role="img" aria-label="${esc(c.title)}" viewBox="0 0 ${w} ${h}" width="100%" xmlns="http://www.w3.org/2000/svg">${grid}${zero}${xl}${lines}</svg><div class="legend">${leg}</div>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}</figure>`;
}

const CSS = `*{box-sizing:border-box}body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1b2233;max-width:880px;margin:0 auto;padding:24px}header{border-bottom:3px solid #1f4fd8;padding-bottom:12px;margin-bottom:16px}h1{font-size:26px;margin:4px 0}h2{font-size:18px;margin:28px 0 8px;border-bottom:1px solid #d9dde5;padding-bottom:4px}h3{font-size:14px;margin:16px 0 4px}.brand{font-size:12px;color:#475066}.sub{color:#475066;margin:0}table{border-collapse:collapse;width:100%;margin:6px 0 10px;font-size:12.5px}th,td{border:1px solid #d9dde5;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eef1f7}tr{break-inside:avoid}.note{font-size:12px;color:#475066;margin:2px 0 8px}.chart{margin:12px 0;break-inside:avoid}.chart figcaption{font-weight:600;font-size:13px}.legend{font-size:12px}.lg{margin-right:12px;white-space:nowrap}.lg i{display:inline-block;width:12px;height:3px;margin-right:4px;vertical-align:middle}.box{border:1px solid #d9dde5;background:#f7f8fb;padding:8px 12px;border-radius:4px}.ai{border:1px dashed #b0287a;padding:8px 12px;border-radius:4px}footer{margin-top:32px;border-top:1px solid #d9dde5;padding-top:8px;font-size:12px;color:#475066}ul{padding-left:20px}a{color:#1f4fd8}@media print{body{padding:0;max-width:none}h2{break-after:avoid}a{color:inherit;text-decoration:none}}`;

export function reportHtml(r: Report): string {
  const date = r.generatedAt.slice(0, 10);
  const list = (a: string[]) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const table = (t: Report['sections'][number]['tables'] extends (infer U)[] | undefined ? U : never) => `${t.caption ? `<h3>${esc(t.caption)}</h3>` : ''}<table><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${t.note ? `<p class="note">${esc(t.note)}</p>` : ''}`;
  const sec = r.sections.map((s) => `<section><h2>${esc(s.heading)}</h2>${(s.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`).join('')}${(s.tables ?? []).map(table).join('')}${(s.charts ?? []).map((c) => chartSvg(c)).join('')}</section>`).join('');
  const ai = r.narrative ? `<section><h2>AI-written narrative</h2><div class="ai"><p class="note">Written by ${esc(r.narrative.model)} from the figures in this report only, then checked against them. ${esc(r.narrative.note)} Every number in the tables and charts comes from the platform data, not from the model.</p>${r.narrative.text.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('')}</div></section>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)}</title><style>${CSS}</style></head><body>
<header><div class="brand">MacroVista · a Rudra Labs project · generated ${esc(date)}</div><h1>${esc(r.title)}</h1><p class="sub">${esc(r.subtitle)}</p></header>
<section><h2>Executive summary</h2>${list(r.summary)}</section>
<section><h2>Objective</h2><p>${esc(r.objective)}</p><p><strong>Countries:</strong> ${esc(r.countries.join(', '))}</p></section>
${sec}${ai}
<section><h2>Methodology</h2>${list(r.methodology)}</section>
<section><h2>Limitations</h2>${list(r.limitations)}</section>
<section><h2>Data dates</h2>${list(r.dataDates)}</section>
<section><h2>Sources</h2><ul>${r.sources.map((s) => `<li>${esc(s.label)}${s.url ? ` — <a href="${esc(s.url)}">${esc(s.url)}</a>` : ''}</li>`).join('')}</ul></section>
<footer>MacroVista, a Rudra Labs project. Data: World Bank WDI (CC BY 4.0) and WITS (UN Comtrade). Generated ${esc(r.generatedAt)}. Educational and research use only; not investment, policy or legal advice.</footer></body></html>`;
}
