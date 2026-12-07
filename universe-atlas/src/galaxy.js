import * as THREE from 'three';
import { mulberry32 } from './textures.js';

function gaussian(rand) {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Logarithmic spiral: angle of arm `i` at radius r.
export function armAngle(r, i, { arms, k, r0 }) {
  return (i * Math.PI * 2) / arms + k * Math.log(r / r0);
}

/**
 * Procedural spiral galaxy as a point cloud.
 * opts: count, radius, arms, k (winding), r0 (arm start radius), armWeights,
 * spread, bulgeFrac, bar (stretch factor; 0 = none), barAngle, thickness,
 * colors {core, arm, outer, hii}, size, seed
 */
export function makeSpiralGalaxy(opts, sprite) {
  const o = {
    arms: 2, k: 2.6, r0: 0.1 * opts.radius, spread: 0.3, bulgeFrac: 0.18, bar: 0, barAngle: 0,
    thickness: 0.03, interarm: 0.3, size: 0.3, seed: 1,
    colors: { core: '#ffd9a0', arm: '#9fc4ff', outer: '#6f8fd8', hii: '#ff8fb8' },
    ...opts,
  };
  const rand = mulberry32(o.seed);
  const weights = o.armWeights ?? new Array(o.arms).fill(1);
  const wSum = weights.reduce((a, b) => a + b, 0);
  const pickArm = () => {
    let x = rand() * wSum;
    for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x <= 0) return i; }
    return weights.length - 1;
  };
  const core = new THREE.Color(o.colors.core), arm = new THREE.Color(o.colors.arm),
    outer = new THREE.Color(o.colors.outer), hii = new THREE.Color(o.colors.hii);
  const pos = new Float32Array(o.count * 3), col = new Float32Array(o.count * 3);
  const c = new THREE.Color();
  const cb = Math.cos(o.barAngle), sb = Math.sin(o.barAngle);

  for (let n = 0; n < o.count; n++) {
    let x, y, z, bright;
    if (rand() < o.bulgeFrac) {
      const s = o.radius * 0.07;
      x = gaussian(rand) * s * (o.bar ? o.bar : 1);
      z = gaussian(rand) * s;
      y = gaussian(rand) * s * 0.55;
      const rx = x * cb - z * sb, rz = x * sb + z * cb;
      x = rx; z = rz;
      c.copy(core);
      bright = 0.55 + rand() * 0.45;
    } else {
      let r;
      do { r = o.r0 * 0.6 + (-Math.log(1 - rand() * 0.995) * o.radius) / 3.3; } while (r > o.radius);
      let theta;
      const inArm = rand() > o.interarm;
      if (inArm) {
        const i = pickArm();
        theta = armAngle(Math.max(r, o.r0 * 0.6), i, o) + gaussian(rand) * o.spread * (0.6 + 0.4 * (o.r0 / r));
      } else {
        theta = rand() * Math.PI * 2;
      }
      const jitter = gaussian(rand) * o.radius * 0.012;
      x = Math.cos(theta) * r + jitter;
      z = Math.sin(theta) * r + gaussian(rand) * o.radius * 0.012;
      y = gaussian(rand) * o.radius * o.thickness * (1 - 0.6 * (r / o.radius));
      const t = r / o.radius;
      c.copy(core).lerp(arm, Math.min(1, t * 2.2)).lerp(outer, Math.max(0, t - 0.55) * 1.6);
      if (inArm && rand() < 0.04) c.copy(hii);
      bright = inArm ? 0.5 + rand() * 0.5 : 0.25 + rand() * 0.35;
    }
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    col[n * 3] = c.r * bright; col[n * 3 + 1] = c.g * bright; col[n * 3 + 2] = c.b * bright;
  }
  return pointsFrom(pos, col, o.size, sprite);
}

// Irregular dwarf galaxy: lumpy blob of stars.
export function makeIrregularGalaxy({ count, radius, seed = 5, size = 0.3, color = '#cfe0ff', flatten = 0.6 }, sprite) {
  const rand = mulberry32(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const base = new THREE.Color(color), warm = new THREE.Color('#ffd6a8'), pink = new THREE.Color('#ff9ac4');
  const clumps = Array.from({ length: 5 }, () => [gaussian(rand) * radius * 0.5, gaussian(rand) * radius * 0.2, gaussian(rand) * radius * 0.5]);
  const c = new THREE.Color();
  for (let n = 0; n < count; n++) {
    const cl = rand() < 0.55 ? clumps[Math.floor(rand() * clumps.length)] : [0, 0, 0];
    const s = cl[0] === 0 && cl[2] === 0 ? radius * 0.45 : radius * 0.2;
    pos[n * 3] = cl[0] + gaussian(rand) * s;
    pos[n * 3 + 1] = cl[1] + gaussian(rand) * s * flatten;
    pos[n * 3 + 2] = cl[2] + gaussian(rand) * s;
    c.copy(base).lerp(warm, rand() * 0.4);
    if (rand() < 0.03) c.copy(pink);
    const b = 0.4 + rand() * 0.6;
    col[n * 3] = c.r * b; col[n * 3 + 1] = c.g * b; col[n * 3 + 2] = c.b * b;
  }
  return pointsFrom(pos, col, size, sprite);
}

function pointsFrom(pos, col, size, sprite) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size, map: sprite, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

export function makeStarfield(count, radius, seed, sprite, size = 1.2) {
  const rand = mulberry32(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const c = new THREE.Color();
  const tints = ['#ffffff', '#cfe0ff', '#ffe6c2', '#ffd0a0', '#a9c4ff'].map((h) => new THREE.Color(h));
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1, phi = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = radius * (0.85 + rand() * 0.15);
    pos[i * 3] = s * Math.cos(phi) * r; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = s * Math.sin(phi) * r;
    c.copy(tints[Math.floor(rand() * tints.length)]).multiplyScalar(0.25 + Math.pow(rand(), 3) * 0.9);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const pts = pointsFrom(pos, col, size, sprite);
  pts.material.sizeAttenuation = false;
  return pts;
}
