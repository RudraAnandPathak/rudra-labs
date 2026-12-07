// Live data access. Every function validates the response and returns { ok, data?, error? }.
// Nothing here fabricates data: if a source is unreachable or looks degraded, the caller shows "unavailable".
// Keys: set VITE_NASA_API_KEY at build time for a higher rate limit; DEMO_KEY is the public default.
const KEY = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_NASA_API_KEY) || 'DEMO_KEY';
const cache = new Map();
const TTL = 10 * 60 * 1000;

async function getJSON(url, { timeout = 12000, text = false } = {}) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.t < TTL) return hit.v;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const v = text ? await res.text() : await res.json();
    cache.set(url, { t: Date.now(), v });
    return v;
  } finally { clearTimeout(timer); }
}
const fail = (e) => ({ ok: false, error: e?.name === 'AbortError' ? 'The request timed out.' : (e?.message || 'Network error') });
const iso = (d) => d.toISOString().slice(0, 10);

// ---- APOD. The endpoint has been seen returning placeholder payloads (generic logo, identical text for every date),
// so each response is validated before it is shown.
export function validateApod(d, wantDate) {
  if (!d || typeof d !== 'object') return 'Unexpected response.';
  if (!['image', 'video'].includes(d.media_type)) return 'Missing media type.';
  if (typeof d.url !== 'string' || !/^https:\/\//.test(d.url)) return 'Missing media URL.';
  if (/nasa[-_ ]?logo|nasa-logo|NASA_logo/i.test(d.url + (d.hdurl || ''))) return 'The service returned a generic NASA logo instead of the picture.';
  if (typeof d.title !== 'string' || !d.title.trim() || /^NASA Science$/i.test(d.title.trim())) return 'The service returned a placeholder title.';
  if (typeof d.explanation !== 'string' || d.explanation.length < 60) return 'Missing explanation.';
  if (d.date && wantDate && d.date !== wantDate) return 'The returned date does not match the requested date.';
  return null;
}
export async function getApod() {
  const errs = [];
  const seenExplain = new Set();
  for (let back = 0; back < 3; back++) {
    const d = new Date(Date.now() - back * 86400000); const date = iso(d);
    try {
      const j = await getJSON(`https://api.nasa.gov/planetary/apod?api_key=${KEY}&date=${date}`);
      const bad = validateApod(j, date);
      if (bad) { errs.push(`${date}: ${bad}`); continue; }
      if (seenExplain.has(j.explanation)) { errs.push(`${date}: duplicate text`); continue; }
      seenExplain.add(j.explanation);
      return { ok: true, data: j, fetchedAt: new Date(), source: 'NASA APOD API (api.nasa.gov)' };
    } catch (e) { errs.push(`${date}: ${fail(e).error}`); }
  }
  return { ok: false, error: 'Today\'s Astronomy Picture of the Day could not be loaded or the service returned placeholder content.', detail: errs };
}

// ---- NASA Image and Video Library
export async function searchImages(q, { yearStart, count = 6, mustInclude } = {}) {
  try {
    const u = new URL('https://images-api.nasa.gov/search');
    u.searchParams.set('q', q); u.searchParams.set('media_type', 'image'); u.searchParams.set('page_size', String(count * 3));
    if (yearStart) u.searchParams.set('year_start', String(yearStart));
    const j = await getJSON(u.toString());
    const items = (j?.collection?.items || []).map((it) => {
      const d = it.data?.[0]; const prev = (it.links || []).find((l) => l.rel === 'preview');
      if (!d || !prev || !d.nasa_id || d.media_type !== 'image') return null;
      const text = `${d.title} ${(d.keywords || []).join(' ')}`.toLowerCase();
      if (mustInclude && !mustInclude.every((w) => text.includes(w.toLowerCase()))) return null;
      return { id: d.nasa_id, title: d.title, date: d.date_created, credit: d.secondary_creator || d.photographer || d.center || 'NASA', desc: (d.description_508 || d.description || '').replace(/<[^>]+>/g, '').slice(0, 280), thumb: prev.href, page: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}` };
    }).filter(Boolean).slice(0, count);
    return { ok: true, data: items, fetchedAt: new Date(), source: 'NASA Image and Video Library (images-api.nasa.gov)' };
  } catch (e) { return fail(e); }
}
export async function recentImages() {
  const y = new Date().getUTCFullYear();
  const qs = ['webb', 'hubble', 'perseverance', 'galaxy'];
  const res = await Promise.all(qs.map((q) => searchImages(q, { yearStart: y - 1, count: 6 })));
  const items = res.flatMap((r) => (r.ok ? r.data : []));
  if (!items.length) return { ok: false, error: res.find((r) => !r.ok)?.error || 'No recent images were returned.' };
  const seen = new Set();
  const uniq = items.filter((i) => (seen.has(i.id) ? false : seen.add(i.id))).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 8);
  return { ok: true, data: uniq, fetchedAt: new Date(), source: 'NASA Image and Video Library (images-api.nasa.gov)' };
}

// ---- Near-Earth objects (NASA/JPL CNEOS via NeoWs)
export async function getNeos() {
  const a = new Date(), b = new Date(Date.now() + 2 * 86400000);
  try {
    const j = await getJSON(`https://api.nasa.gov/neo/rest/v1/feed?start_date=${iso(a)}&end_date=${iso(b)}&api_key=${KEY}`);
    const days = j?.near_earth_objects;
    if (!days || typeof days !== 'object') throw new Error('Unexpected response.');
    const rows = Object.values(days).flat().map((n) => {
      const c = n.close_approach_data?.[0];
      if (!c || !n.name) return null;
      return { name: n.name.replace(/[()]/g, '').trim(), when: c.close_approach_date_full, whenMs: c.epoch_date_close_approach, lunar: parseFloat(c.miss_distance?.lunar), km: parseFloat(c.miss_distance?.kilometers), kms: parseFloat(c.relative_velocity?.kilometers_per_second), dMin: n.estimated_diameter?.meters?.estimated_diameter_min, dMax: n.estimated_diameter?.meters?.estimated_diameter_max, hazardous: !!n.is_potentially_hazardous_asteroid, url: n.nasa_jpl_url };
    }).filter((r) => r && isFinite(r.lunar)).sort((x, y) => x.whenMs - y.whenMs);
    return { ok: true, data: rows, fetchedAt: new Date(), source: 'NASA/JPL CNEOS via NeoWs (api.nasa.gov)' };
  } catch (e) { return fail(e); }
}

// ---- NASA Exoplanet Archive (TAP). Errors come back as VOTable XML even when CSV is requested.
const TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync';
export function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
async function tap(query) {
  const text = await getJSON(`${TAP}?query=${encodeURIComponent(query)}&format=csv`, { text: true, timeout: 25000 });
  if (/^\s*</.test(text)) throw new Error('The archive returned an error response.');
  const [head, ...body] = parseCSV(text.trim());
  if (!head || head.length < 2) throw new Error('Unexpected archive response.');
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] === '' ? null : r[i]])));
}
const num = (v) => (v == null ? null : (isFinite(+v) ? +v : null));
const toPlanet = (r) => ({ name: r.pl_name, host: r.hostname, year: num(r.disc_year), method: r.discoverymethod, distLy: num(r.sy_dist) != null ? num(r.sy_dist) * 3.26156 : null, rE: num(r.pl_rade), mE: num(r.pl_bmasse), P: num(r.pl_orbper), a: num(r.pl_orbsmax), teq: num(r.pl_eqt), hostTeff: num(r.st_teff), hostL: num(r.st_lum) != null ? 10 ** num(r.st_lum) : null, count: num(r.sy_pnum), pub: r.disc_pubdate, facility: r.disc_facility, status: 'confirmed' });
const COLS = 'pl_name,hostname,disc_year,discoverymethod,sy_dist,pl_rade,pl_bmasse,pl_orbper,pl_orbsmax,pl_eqt,st_teff,st_lum,sy_pnum,disc_pubdate,disc_facility';
export async function getExoCatalog() {
  try {
    const rows = await tap(`select ${COLS} from pscomppars`);
    const data = rows.map(toPlanet).filter((p) => p.name);
    if (data.length < 1000) throw new Error('The archive returned fewer rows than expected.');
    return { ok: true, data, fetchedAt: new Date(), source: 'NASA Exoplanet Archive, Planetary Systems Composite Parameters table (TAP)' };
  } catch (e) { return fail(e); }
}
export async function getRecentExoplanets() {
  try {
    const y = new Date().getUTCFullYear();
    let rows = await tap(`select ${COLS} from pscomppars where disc_year=${y} order by disc_pubdate desc`);
    if (!rows.length) rows = await tap(`select ${COLS} from pscomppars where disc_year=${y - 1} order by disc_pubdate desc`);
    return { ok: true, data: rows.map(toPlanet).slice(0, 10), total: rows.length, fetchedAt: new Date(), source: 'NASA Exoplanet Archive (TAP)' };
  } catch (e) { return fail(e); }
}
