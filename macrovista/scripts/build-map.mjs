// Builds public/data/map.json: Natural Earth 110m country shapes (via the world-atlas package) keyed by ISO3 codes.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import iso from 'i18n-iso-countries';
const require = createRequire(import.meta.url);
const topo = JSON.parse(fs.readFileSync(require.resolve('world-atlas/countries-110m.json'), 'utf8'));
const fc = feature(topo, topo.objects.countries);
const round = (c) => (typeof c[0] === 'number' ? [Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100] : c.map(round));
const feats = [];
const unmatched = [];
for (const f of fc.features) {
  let iso3 = f.id ? iso.numericToAlpha3(String(f.id).padStart(3, '0')) : null;
  if (!iso3 && f.properties.name === 'Kosovo') iso3 = 'XKX';
  if (!iso3) { unmatched.push(f.properties.name); continue; }
  feats.push({ type: 'Feature', properties: { iso3, name: f.properties.name }, geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } });
}
fs.writeFileSync('public/data/map.json', JSON.stringify({ type: 'FeatureCollection', source: 'Natural Earth 110m via world-atlas (public domain)', features: feats }));
console.log(`map: ${feats.length} shapes; no ISO code for: ${unmatched.join(', ') || 'none'}`);
