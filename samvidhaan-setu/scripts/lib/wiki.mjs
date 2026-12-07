// Minimal Wikipedia reader used by the data scripts. Wikipedia text is CC BY-SA 4.0; every record keeps its source URL.
import * as cheerio from 'cheerio';

export const UA = { 'User-Agent': 'SamvidhaanSetu/0.1 (Rudra Labs educational civic project; data scripts)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

let lastCall = 0;
export async function api(params, tries = 6) {
  const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; i < tries; i++) {
    const wait = lastCall + 1300 - Date.now();           // global throttle: at most ~1 request / 1.3 s
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.json();
      if (r.status === 429 || r.status >= 500) {
        const ra = parseInt(r.headers.get('retry-after') || '0', 10);
        await sleep(Math.max(ra * 1000, 4000 * (i + 1)));
        continue;
      }
      throw new Error('HTTP ' + r.status);
    } catch (e) { if (i === tries - 1) throw e; await sleep(2000 * (i + 1)); }
  }
  throw new Error('Wikipedia API failed: ' + url);
}

export async function pageHtml(title) {
  const j = await api({ action: 'parse', page: title, prop: 'text|revid', redirects: '1' });
  const $ = cheerio.load(j.parse.text);
  $('sup.reference, style, .mw-editsection, .navbar, .reference, .noprint').remove();
  return { $, title: j.parse.title, revid: j.parse.revid, url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(j.parse.title.replace(/ /g, '_')) };
}

export const txt = el => el.text().replace(/\[[^\]]*\]/g, '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

// Expand rowspan/colspan into a rectangular grid of cell texts.
export function tableToGrid($, table) {
  const grid = [];
  $(table).find('tr').each((r, tr) => {
    grid[r] = grid[r] || [];
    let c = 0;
    $(tr).children('th,td').each((_, cell) => {
      while (grid[r][c] !== undefined) c++;
      const el = $(cell);
      const rs = Math.min(parseInt(el.attr('rowspan') || '1', 10) || 1, 60);
      const cs = Math.min(parseInt(el.attr('colspan') || '1', 10) || 1, 20);
      const text = txt(el);
      const link = el.find('a[href^="/wiki/"]').first().attr('title') || null;
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) {
        grid[r + i] = grid[r + i] || [];
        grid[r + i][c + j] = { text: text, link, isHeader: cell.tagName === 'th' };
      }
      c += cs;
    });
  });
  return grid;
}

export function rowsWithHeader(grid) {
  // header = first row containing at least 2 <th>
  const h = grid.findIndex(row => row && row.filter(x => x && x.isHeader).length >= 2);
  if (h < 0) return null;
  const headers = grid[h].map(x => (x?.text || '').toLowerCase());
  return { headers, rows: grid.slice(h + 1).filter(Boolean) };
}
export const col = (headers, re) => headers.findIndex(h => re.test(h));
