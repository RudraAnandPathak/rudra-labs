// Low-precision ephemeris computed locally in the browser. NOT observed data.
// Planets: JPL Solar System Dynamics "Keplerian Elements for Approximate Positions
// of the Major Planets", Table 1 (valid 1800-2050 AD). Moon: truncated lunar series
// (Astronomical Almanac low-precision formulae). Accuracy is stated in ACCURACY below.
export const AU_KM = 149597870.7;
export const ACCURACY = {
  planets: 'within about 10 arcminutes over 1800-2050 (checked against astropy)',
  moon: 'within about 0.5 degrees; phase times typically within a couple of hours',
};
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const norm360 = x => ((x % 360) + 360) % 360;
const norm180 = x => { x = norm360(x); return x > 180 ? x - 360 : x; };

// [a, da, e, de, I, dI, L, dL, varpi, dvarpi, Omega, dOmega]  (per Julian century)
const EL = {
  mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus:   [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  earth:   [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0.0, 0.0],
  mars:    [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn:  [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  uranus:  [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
  neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
  pluto:   [39.48211675, -0.00031596, 0.24882730, 0.00005170, 17.14001206, 0.00004818, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482],
};
export const PLANET_IDS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

export const jdFromDate = d => d.getTime() / 86400000 + 2440587.5;
export const dateFromJD = jd => new Date((jd - 2440587.5) * 86400000);
const centuries = jd => (jd - 2451545.0) / 36525;

function solveKepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 12; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d; if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

/** Heliocentric ecliptic (J2000) rectangular coordinates in AU. */
export function helio(id, jd) {
  const p = EL[id], T = centuries(jd);
  const a = p[0] + p[1] * T, e = p[2] + p[3] * T, I = (p[4] + p[5] * T) * D2R;
  const L = p[6] + p[7] * T, wbar = p[8] + p[9] * T, Om = (p[10] + p[11] * T) * D2R;
  const w = wbar * D2R - Om;
  const M = norm180(L - wbar) * D2R;
  const E = solveKepler(M, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
  return {
    x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    z: (sw * sI) * xp + (cw * sI) * yp,
    r: Math.hypot(xp, yp),
  };
}

const OBL_J2000 = 23.43928 * D2R;
export function eclToEq(x, y, z, eps = OBL_J2000) {
  const ce = Math.cos(eps), se = Math.sin(eps);
  return { x, y: y * ce - z * se, z: y * se + z * ce };
}
const ra_dec = v => ({ ra: norm360(Math.atan2(v.y, v.x) * R2D) / 15, dec: Math.atan2(v.z, Math.hypot(v.x, v.y)) * R2D });

/** Geocentric ecliptic J2000 vector of a planet (AU). */
export function geoVec(id, jd) {
  const p = helio(id, jd), e = helio('earth', jd);
  return { x: p.x - e.x, y: p.y - e.y, z: p.z - e.z };
}
export const eclLon = v => norm360(Math.atan2(v.y, v.x) * R2D);
export const eclLat = v => Math.atan2(v.z, Math.hypot(v.x, v.y)) * R2D;

/** Sun's geocentric ecliptic longitude (J2000 frame). */
export function sunLon(jd) { const e = helio('earth', jd); return eclLon({ x: -e.x, y: -e.y, z: -e.z }); }
/** Precession in ecliptic longitude from J2000 to date, degrees. */
const precess = jd => 1.396971 * centuries(jd) + 0.0003086 * centuries(jd) ** 2;

/** Moon: geocentric ecliptic longitude/latitude of date (deg) and distance (km). */
export function moon(jd) {
  const T = centuries(jd), s = (a, b) => Math.sin((a + b * T) * D2R), c = (a, b) => Math.cos((a + b * T) * D2R);
  const lon = 218.32 + 481267.881 * T + 6.29 * s(135.0, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22)
    + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03);
  const lat = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21);
  const par = 0.9508 + 0.0518 * c(135.0, 477198.87) + 0.0095 * c(259.3, -413335.36) + 0.0078 * c(235.7, 890534.22) + 0.0028 * c(269.9, 954397.74);
  return { lonDate: norm360(lon), lat, distKm: 6378.14 / Math.sin(par * D2R) };
}
const sunLonDate = jd => norm360(sunLon(jd) + precess(jd));
/** Moon-Sun elongation, degrees 0..360 (0 = new). */
export const moonElong = jd => norm360(moon(jd).lonDate - sunLonDate(jd));
export function moonPhase(jd) {
  const el = moonElong(jd);
  return { elongation: el, illumination: (1 - Math.cos(el * D2R)) / 2, waxing: el < 180, ...moon(jd) };
}
export function phaseName(el) {
  const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  return names[Math.floor(((el + 22.5) % 360) / 45)];
}

function bisect(f, a, b, tol = 1 / 1440) {
  let fa = f(a);
  for (let i = 0; i < 60 && b - a > tol; i++) { const m = (a + b) / 2, fm = f(m); if ((fa < 0) === (fm < 0)) { a = m; fa = fm; } else b = m; }
  return (a + b) / 2;
}
/** Next principal phases (0 new, 90 first q, 180 full, 270 last q) after jd. */
export function nextPhases(jd, count = 4) {
  const out = [], target = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
  let t = jd, guard = 0;
  while (out.length < count && guard++ < 40) {
    const el = moonElong(t), next = (Math.floor(el / 90) + 1) * 90, dt = (next - el) / 12.19; // mean 12.19 deg/day
    const f = x => norm180(moonElong(x) - next % 360);
    const lo = t + Math.max(0, dt - 1.2), hi = t + dt + 1.2;
    const jdp = bisect(f, lo, hi);
    out.push({ jd: jdp, name: target[(next / 90) % 4] });
    t = jdp + 0.5;
  }
  return out;
}

/** Equinoxes and solstices for a year (UTC jd). Sun's apparent longitude of date, no nutation/aberration (about +-few minutes). */
export function seasons(year) {
  const res = [], names = [['March equinox', 0], ['June solstice', 90], ['September equinox', 180], ['December solstice', 270]];
  const approx = [79, 171, 265, 355];
  names.forEach(([n, lam], i) => {
    const j0 = jdFromDate(new Date(Date.UTC(year, 0, 1))) + approx[i];
    const f = x => norm180(sunLonDate(x) - lam - 0.0057); // -0.0057 deg ~ aberration
    res.push({ name: n, jd: bisect(f, j0 - 5, j0 + 5) });
  });
  return res;
}

/** Elongation of a planet from the Sun, signed -180..180 (positive = east of Sun, evening sky). */
export const elongation = (id, jd) => norm180(eclLon(geoVec(id, jd)) - sunLon(jd));
/** Next oppositions of an outer planet after jd. */
export function nextOppositions(id, jd, count = 2) {
  const out = []; let t = jd; const step = 5;
  let prev = elongation(id, t) - 180 * Math.sign(elongation(id, t) || 1);
  let guard = 0;
  const f = x => { const e = elongation(id, x); return e >= 0 ? e - 180 : e + 180; };
  while (out.length < count && guard++ < 400) {
    const a = t, b = t + step; const fa = f(a), fb = f(b);
    if (Math.sign(fa) !== Math.sign(fb) && Math.abs(fa) < 90 && Math.abs(fb) < 90) {
      out.push(bisect(f, a, b, 1 / 288));
    }
    t = b;
  }
  return out;
}
/** Next greatest elongations / conjunctions for Mercury, Venus (search of elongation extrema). */
export function nextGreatestElongations(id, jd, count = 2) {
  const out = []; let t = jd, prev = elongation(id, t - 1), cur = elongation(id, t), guard = 0;
  while (out.length < count && guard++ < 3000) {
    const nxt = elongation(id, t + 1);
    if (Math.abs(cur) > 10 && ((Math.abs(cur) >= Math.abs(prev)) && (Math.abs(cur) > Math.abs(nxt)))) out.push({ jd: t, deg: cur });
    prev = cur; cur = nxt; t += 1;
  }
  return out;
}

/** Equatorial coordinates of date for a planet (geocentric), plus distances. */
export function planetSky(id, jd) {
  const g = geoVec(id, jd), h = helio(id, jd);
  const lon = eclLon(g) + precess(jd), lat = eclLat(g), r = Math.hypot(g.x, g.y, g.z);
  const T = centuries(jd), eps = (23.439291 - 0.0130042 * T) * D2R;
  const v = eclToEq(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), eps);
  const eq = ra_dec(v);
  const j = ra_dec(eclToEq(g.x, g.y, g.z));
  return { ...eq, raJ2000: j.ra, decJ2000: j.dec, distAU: r, helioAU: h.r, elongation: elongation(id, jd), lonJ2000: eclLon(g), lat };
}
export function moonSky(jd) {
  const m = moon(jd), T = centuries(jd), eps = (23.439291 - 0.0130042 * T) * D2R;
  const v = eclToEq(Math.cos(m.lat * D2R) * Math.cos(m.lonDate * D2R), Math.cos(m.lat * D2R) * Math.sin(m.lonDate * D2R), Math.sin(m.lat * D2R), eps);
  return { ...ra_dec(v), distKm: m.distKm };
}
export function sunSky(jd) {
  const lon = sunLonDate(jd), T = centuries(jd), eps = (23.439291 - 0.0130042 * T) * D2R;
  const v = eclToEq(Math.cos(lon * D2R), Math.sin(lon * D2R), 0, eps);
  return { ...ra_dec(v), distAU: helio('earth', jd).r };
}
/** Greenwich mean sidereal time in degrees. */
export const gmst = jd => norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
/** Altitude/azimuth (deg) for equatorial coords (ra hours, dec deg) at lat/lon (deg, east +). No refraction. */
export function altAz(ra, dec, jd, lat, lon) {
  const H = norm360(gmst(jd) + lon - ra * 15) * D2R, d = dec * D2R, p = lat * D2R;
  const sinAlt = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H));
  return { alt: alt * R2D, az: norm360(az * R2D) };
}
export const compass = az => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(az / 22.5) % 16];

/** Kopparapu et al. (2013) conservative habitable-zone limits; returns AU (runaway greenhouse inner, maximum greenhouse outer). */
export function habitableZone(lumSolar, teff) {
  const T = teff - 5780, f = c => c[0] + c[1] * T + c[2] * T ** 2 + c[3] * T ** 3 + c[4] * T ** 4;
  const inner = f([1.107, 1.332e-4, 1.580e-8, -8.308e-12, -1.931e-15]);
  const outer = f([0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16]);
  return { innerAU: Math.sqrt(lumSolar / inner), outerAU: Math.sqrt(lumSolar / outer) };
}
