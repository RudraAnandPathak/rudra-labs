// OrbitWatch — orbital mechanics helpers (pure functions, unit-tested).
import {
  json2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles,
  sunPos, jday, shadowFraction, degreesLat, degreesLong,
} from 'satellite.js';

export const EARTH_RADIUS_KM = 6371.0;
const EARTH_EQ_RADIUS_KM = 6378.137;
const MU = 398600.4418; // km^3/s^2
const AU_KM = 149597870.7;
const DEG = Math.PI / 180;

export function satrecFromOMM(omm) {
  try {
    const rec = json2satrec(omm);
    return rec && !rec.error ? rec : null;
  } catch {
    return null;
  }
}

/** Earth-fixed position + geodetic data at `date`, or null if SGP4 fails. */
export function propagateAt(satrec, date) {
  const pv = propagate(satrec, date);
  if (!pv || !pv.position || Number.isNaN(pv.position.x)) return null;
  const gmst = gstime(date);
  const geo = eciToGeodetic(pv.position, gmst);
  const v = pv.velocity;
  return {
    eci: pv.position,
    ecf: eciToEcf(pv.position, gmst),
    lat: degreesLat(geo.latitude),
    lon: degreesLong(geo.longitude),
    alt: geo.height,
    speed: Math.hypot(v.x, v.y, v.z),
    gmst,
  };
}

/** Derived orbital parameters straight from the OMM elements. */
export function orbitalSummary(omm) {
  const mm = Number(omm.MEAN_MOTION); // rev/day
  const e = Number(omm.ECCENTRICITY);
  const n = (mm * 2 * Math.PI) / 86400; // rad/s
  const a = Math.cbrt(MU / (n * n));
  const apogee = a * (1 + e) - EARTH_EQ_RADIUS_KM;
  const perigee = a * (1 - e) - EARTH_EQ_RADIUS_KM;
  return {
    periodMin: 1440 / mm,
    semiMajorKm: a,
    apogeeKm: apogee,
    perigeeKm: perigee,
    inclination: Number(omm.INCLINATION),
    eccentricity: e,
    orbitClass: classifyOrbit({ periodMin: 1440 / mm, e, apogee, perigee }),
  };
}

export function classifyOrbit({ periodMin, e, apogee, perigee }) {
  if (e > 0.25) return 'HEO';
  if (periodMin >= 1400 && periodMin <= 1480 && e < 0.05) return 'GEO';
  if (perigee < 2000 && apogee < 2000) return 'LEO';
  if (apogee < 35000) return 'MEO';
  return 'HEO';
}

/** Age of the element set in days. CelesTrak EPOCH has no zone suffix: it is UTC. */
export function epochAgeDays(omm, now = new Date()) {
  const s = String(omm.EPOCH || '');
  const t = Date.parse(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isFinite(t) ? (now.getTime() - t) / 86400000 : NaN;
}

/** COSPAR launch id ("2026-249A" -> "2026-249"). */
export function launchIdOf(objectId) {
  const m = /^(\d{4}-\d{3})/.exec(String(objectId || ''));
  return m ? m[1] : null;
}

/** Sun direction as a unit vector in the Earth-fixed frame. */
export function sunDirectionEcf(date) {
  const { rsun } = sunPos(jday(date));
  const ecf = eciToEcf({ x: rsun.x, y: rsun.y, z: rsun.z }, gstime(date));
  const r = Math.hypot(ecf.x, ecf.y, ecf.z);
  return { x: ecf.x / r, y: ecf.y / r, z: ecf.z / r };
}

function observerGeodetic(obs) {
  return { latitude: obs.lat * DEG, longitude: obs.lon * DEG, height: (obs.altM || 0) / 1000 };
}

export function lookAngles(satrec, obs, date) {
  const p = propagateAt(satrec, date);
  if (!p) return null;
  const la = ecfToLookAngles(observerGeodetic(obs), p.ecf);
  return { az: la.azimuth / DEG, el: la.elevation / DEG, range: la.rangeSat, p };
}

export function sunElevation(obs, date) {
  const { rsun } = sunPos(jday(date));
  const ecf = eciToEcf({ x: rsun.x * AU_KM, y: rsun.y * AU_KM, z: rsun.z * AU_KM }, gstime(date));
  return ecfToLookAngles(observerGeodetic(obs), ecf).elevation / DEG;
}

export function isSunlit(satEci, date) {
  const { rsun } = sunPos(jday(date));
  return shadowFraction(rsun, satEci) < 0.5;
}

/**
 * Predict passes above `minEl` degrees over the observer.
 * Coarse 30 s scan, then bisection refines rise/set to ~1 s.
 * `visible` = satellite sunlit while the observer's sky is dark (sun < -6°) at peak.
 */
export function predictPasses(satrec, obs, { start = new Date(), hours = 72, minEl = 10, step = 30, max = 20 } = {}) {
  const elAt = (t) => {
    const la = lookAngles(satrec, obs, new Date(t));
    return la ? la.el : -90;
  };
  const refine = (lo, hi, rising) => {
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const above = elAt(mid) >= minEl;
      if (above === rising) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  };

  const passes = [];
  const t0 = start.getTime();
  const tEnd = t0 + hours * 3600000;
  const dt = step * 1000;
  let prevT = t0;
  let prevAbove = elAt(t0) >= minEl;
  let current = prevAbove ? { rise: t0, maxEl: -90, maxT: t0, partial: true } : null;

  for (let t = t0 + dt; t <= tEnd && passes.length < max; t += dt) {
    const el = elAt(t);
    const above = el >= minEl;
    if (above && !prevAbove) current = { rise: refine(prevT, t, true), maxEl: -90, maxT: t };
    if (above && current && el > current.maxEl) { current.maxEl = el; current.maxT = t; }
    if (!above && prevAbove && current) {
      current.set = refine(prevT, t, false);
      passes.push(finishPass(satrec, obs, current));
      current = null;
    }
    prevT = t; prevAbove = above;
  }
  return passes;
}

function finishPass(satrec, obs, c) {
  // refine peak with a short ternary search
  let lo = Math.max(c.rise, c.maxT - 60000);
  let hi = Math.min(c.set, c.maxT + 60000);
  const el = (t) => lookAngles(satrec, obs, new Date(t))?.el ?? -90;
  for (let i = 0; i < 20; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (el(m1) < el(m2)) lo = m1; else hi = m2;
  }
  const peakT = (lo + hi) / 2;
  const peak = lookAngles(satrec, obs, new Date(peakT));
  const riseLa = lookAngles(satrec, obs, new Date(c.rise));
  const setLa = lookAngles(satrec, obs, new Date(c.set));
  const darkSky = sunElevation(obs, new Date(peakT)) < -6;
  const sunlit = peak ? isSunlit(peak.p.eci, new Date(peakT)) : false;
  return {
    rise: new Date(c.rise),
    set: new Date(c.set),
    peak: new Date(peakT),
    maxEl: peak ? peak.el : c.maxEl,
    riseAz: riseLa?.az ?? null,
    setAz: setLa?.az ?? null,
    durationSec: Math.round((c.set - c.rise) / 1000),
    visible: darkSky && sunlit,
    partial: Boolean(c.partial),
  };
}

export function compass(azDeg) {
  if (azDeg == null || Number.isNaN(azDeg)) return '—';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round((((azDeg % 360) + 360) % 360) / 22.5) % 16];
}

/** Geodetic (deg, km) -> scene coordinates (Earth radius = 1, y = north, lon 0 on +x, 90°E on -z). */
export function geoToScene(latDeg, lonDeg, altKm = 0) {
  const r = 1 + altKm / EARTH_RADIUS_KM;
  const la = latDeg * DEG;
  const lo = lonDeg * DEG;
  return { x: r * Math.cos(la) * Math.cos(lo), y: r * Math.sin(la), z: -r * Math.cos(la) * Math.sin(lo) };
}

/** Earth-fixed km -> scene coordinates. */
export function ecfToScene(ecf) {
  return { x: ecf.x / EARTH_RADIUS_KM, y: ecf.z / EARTH_RADIUS_KM, z: -ecf.y / EARTH_RADIUS_KM };
}

/** Group SATCAT records into launches, newest first. */
export function groupLaunches(records) {
  const map = new Map();
  for (const r of records || []) {
    const id = launchIdOf(r.OBJECT_ID);
    if (!id) continue;
    let L = map.get(id);
    if (!L) {
      L = { id, date: r.LAUNCH_DATE || '', site: r.LAUNCH_SITE || '', owners: new Set(), objects: [], payloads: 0 };
      map.set(id, L);
    }
    if (r.OWNER) L.owners.add(r.OWNER);
    if (r.OBJECT_TYPE === 'PAY') L.payloads++;
    L.objects.push({ norad: r.NORAD_CAT_ID, name: r.OBJECT_NAME, type: r.OBJECT_TYPE, owner: r.OWNER });
  }
  return [...map.values()]
    .map((L) => ({ ...L, owners: [...L.owners], name: launchName(L.objects) }))
    .sort((a, b) => (b.date.localeCompare(a.date)) || b.id.localeCompare(a.id));
}

function launchName(objects) {
  const pay = objects.find((o) => o.type === 'PAY') || objects[0];
  if (!pay) return 'Unknown';
  return String(pay.name).replace(/\s+OBJECT\s+[A-Z]+$/, '').replace(/\s*\[.*\]$/, '');
}

/** Fast path for the worker: Earth-fixed km only (no geodetic conversion). */
export function propagateEcf(satrec, date, gmst) {
  const pv = propagate(satrec, date);
  if (!pv || !pv.position || Number.isNaN(pv.position.x)) return null;
  return eciToEcf(pv.position, gmst);
}

/** The inertial orbit drawn in the Earth-fixed frame of `date` (one revolution). */
export function orbitRing(satrec, date, periodMin, n = 240) {
  const gmst = gstime(date);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = new Date(date.getTime() + (i / n) * periodMin * 60000);
    const pv = propagate(satrec, t);
    if (!pv || !pv.position || Number.isNaN(pv.position.x)) continue;
    pts.push(ecfToScene(eciToEcf(pv.position, gmst)));
  }
  return pts;
}

/** Ground track from -0.25 to +1 revolution, split where it crosses the antimeridian. */
export function groundTrack(satrec, date, periodMin, n = 300) {
  const segs = [];
  let seg = [];
  let prevLon = null;
  for (let i = 0; i <= n; i++) {
    const t = new Date(date.getTime() + (-0.25 + (1.25 * i) / n) * periodMin * 60000);
    const p = propagateAt(satrec, t);
    if (!p) continue;
    if (prevLon !== null && Math.abs(p.lon - prevLon) > 180) { if (seg.length > 1) segs.push(seg); seg = []; }
    seg.push({ lat: p.lat, lon: p.lon });
    prevLon = p.lon;
  }
  if (seg.length > 1) segs.push(seg);
  return segs;
}
