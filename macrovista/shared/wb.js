// World Bank API v2 normalisation. Plain JS so Node scripts, the Pages Function and the app share one implementation.
const ISO3 = /^[A-Z]{3}$/;

/** Throws on the World Bank error shape; returns { page, pages, total, lastupdated, rows }. */
export function parseWbPage(json) {
  if (!Array.isArray(json)) throw new Error('unexpected World Bank response');
  const [head, rows] = json;
  if (head && head.message) throw new Error('World Bank API error: ' + (head.message[0] && head.message[0].value ? head.message[0].value : 'unknown'));
  if (!head || typeof head.pages !== 'number') throw new Error('unexpected World Bank response header');
  return { page: head.page, pages: head.pages, total: head.total, lastupdated: head.lastupdated || null, rows: Array.isArray(rows) ? rows : [] };
}

/** Rows -> { ISO3: [[year, value], ...] } ascending, nulls dropped. Values keep 8 significant digits. */
export function rowsToSeries(rows, keep) {
  const out = {};
  for (const r of rows) {
    const iso = r.countryiso3code;
    if (!iso || !ISO3.test(iso)) continue;
    if (keep && !keep.has(iso)) continue;
    const year = Number(r.date);
    if (!Number.isInteger(year) || r.value === null || r.value === undefined || typeof r.value !== 'number' || !Number.isFinite(r.value)) continue;
    (out[iso] ||= []).push([year, Number(r.value.toPrecision(8))]);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a[0] - b[0]);
  return out;
}
