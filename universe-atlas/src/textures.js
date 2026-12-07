import * as THREE from 'three';

// ---------- seeded noise ----------
function hash3(x, y, z, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function valueNoise3(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), xf), x10 = lerp(c(0, 1, 0), c(1, 1, 0), xf);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), xf), x11 = lerp(c(0, 1, 1), c(1, 1, 1), xf);
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf);
}

export function fbm3(x, y, z, seed, octaves = 5) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3(x * freq, y * freq, z * freq, seed + i * 17);
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return sum / norm;
}

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexToRgb = (hex) => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Paint an equirectangular texture by sampling seamless 3D noise on the sphere.
function paintSphere(w, h, shader) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const lat = (0.5 - j / h) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = (i / w) * Math.PI * 2;
      const x = cl * Math.cos(lon), y = sl, z = cl * Math.sin(lon);
      const [r, g, b] = shader(x, y, z, lat, lon);
      const k = (j * w + i) * 4;
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function planetTexture(spec) {
  const W = 512, H = 256;
  if (spec.type === 'earth') {
    const ocean = hexToRgb('#1d4f91'), deep = hexToRgb('#0e2f63'), land = hexToRgb('#3f7a3a'), desert = hexToRgb('#b59a62'), ice = [240, 244, 248];
    return paintSphere(W, H, (x, y, z, lat) => {
      const n = fbm3(x * 2.2 + 5, y * 2.2, z * 2.2, spec.seed, 6);
      const cloud = fbm3(x * 4 + 11, y * 4, z * 4, spec.seed + 99, 4);
      let c;
      if (Math.abs(lat) > 1.2) c = ice;
      else if (n > 0.53) c = mixRgb(land, desert, Math.max(0, Math.min(1, (fbm3(x * 5, y * 5, z * 5, spec.seed + 3) - 0.45) * 3 + (1 - Math.abs(lat) / 1.2) * 0.3 - 0.2)));
      else c = mixRgb(deep, ocean, Math.min(1, n * 1.8));
      const cl = Math.max(0, (cloud - 0.55) * 3);
      return mixRgb(c, [255, 255, 255], Math.min(0.85, cl));
    });
  }
  if (spec.type === 'rocky') {
    const base = hexToRgb(spec.base), accent = hexToRgb(spec.accent);
    return paintSphere(256, 128, (x, y, z, lat) => {
      const n = fbm3(x * 3, y * 3, z * 3, spec.seed, 6);
      const crater = fbm3(x * 12, y * 12, z * 12, spec.seed + 7, 2);
      let c = mixRgb(accent, base, Math.min(1, Math.max(0, (n - 0.3) * 2.2)));
      c = mixRgb(c, accent, crater > 0.7 ? 0.35 : 0);
      if (spec.caps && Math.abs(lat) > 1.3) c = [235, 228, 220];
      return c;
    });
  }
  // gas / ice giants: latitude bands distorted by turbulence
  const cols = spec.colors.map(hexToRgb);
  const turb = spec.turbulence ?? 0.5;
  return paintSphere(W, H, (x, y, z, lat, lon) => {
    const warp = (fbm3(x * 3, y * 6, z * 3, spec.seed, 5) - 0.5) * 0.35 * turb;
    const band = (Math.sin((lat + warp) * 9 + fbm3(x, y * 2, z, spec.seed + 4) * 2) + 1) / 2;
    const idx = band * (cols.length - 1);
    const i0 = Math.floor(idx), i1 = Math.min(cols.length - 1, i0 + 1);
    let c = mixRgb(cols[i0], cols[i1], idx - i0);
    const fine = fbm3(x * 10, y * 30, z * 10, spec.seed + 8, 3);
    c = mixRgb(c, [255, 255, 255], (fine - 0.5) * 0.12 * turb + 0.02);
    if (spec.spot) {
      // Great Red Spot: an oval at ~22°S
      const dLat = (lat + 0.38) / 0.09, dLon = (((lon - 1.2 + Math.PI) % (Math.PI * 2)) - Math.PI) / 0.22;
      const d = dLat * dLat + dLon * dLon;
      if (d < 1) c = mixRgb(c, [190, 90, 60], (1 - d) * 0.9);
    }
    return c;
  });
}

export function ringTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 8;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(42);
  for (let i = 0; i < 512; i++) {
    const t = i / 512;
    // Cassini division near ~0.6 of the band
    let a = 0.25 + 0.55 * Math.sin(t * Math.PI) + (rand() - 0.5) * 0.25;
    if (t > 0.56 && t < 0.63) a *= 0.12;
    if (t < 0.08) a *= t / 0.08;
    const shade = 200 + rand() * 40;
    ctx.fillStyle = `rgba(${shade},${shade * 0.92},${shade * 0.78},${Math.max(0, Math.min(1, a))})`;
    ctx.fillRect(i, 0, 1, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,200,120,0.35)') {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.2, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function starSprite() {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(canvas);
}

export function sunTexture() {
  return paintSphere(256, 128, (x, y, z) => {
    const n = fbm3(x * 6, y * 6, z * 6, 77, 5);
    return mixRgb([255, 150, 40], [255, 236, 170], Math.min(1, Math.max(0, (n - 0.3) * 2)));
  });
}
