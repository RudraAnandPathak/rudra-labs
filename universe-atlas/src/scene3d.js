import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SUN, PLANETS, MOON, BELTS, MILKY_WAY_POIS, MILKY_WAY_INFO, LOCAL_GROUP, LOCAL_GROUP_INFO, SCALES } from './data.js';
import { planetTexture, ringTexture, glowTexture, starSprite, sunTexture, mulberry32 } from './textures.js';
import { makeSpiralGalaxy, makeIrregularGalaxy, makeStarfield, armAngle } from './galaxy.js';
import { helio } from './astro/ephemeris.js';

const V3 = THREE.Vector3;
const DEG = Math.PI / 180;
const isSmall = Math.min(window.innerWidth, window.innerHeight) < 600;

// ---------------------------------------------------------------- renderer
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'label-layer';
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#02030a');
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 20000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.6;
controls.zoomSpeed = 0.9;

const sprite = starSprite();

// Keep galaxy stars between minPx and maxPx on screen, whatever the zoom.
function clampPoints(points, minPx = 1.3, maxPx = 7) {
  points.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <logdepthbuf_vertex>',
      `gl_PointSize = clamp(gl_PointSize, ${minPx.toFixed(2)}, ${maxPx.toFixed(2)});\n#include <logdepthbuf_vertex>`,
    );
  };
  return points;
}

// Distant background stars follow the camera so they read as "infinitely far".
const starfield = makeStarfield(isSmall ? 3000 : 6000, 9000, 9, sprite, 2.2);
scene.add(starfield);
scene.add(new THREE.AmbientLight(0xffffff, 0.06));

// ---------------------------------------------------------------- registry
const objects = new Map(); // id -> { id, scale, data, anchor, visR, focusDist, label }
const groups = {};

function makeLabel(text, id, cls = '') {
  const el = document.createElement('button');
  el.className = `label ${cls}`;
  el.type = 'button';
  el.innerHTML = `<span class="dot"></span><span class="txt">${text}</span>`;
  el.addEventListener('click', (e) => { e.stopPropagation(); select(id); });
  const obj = new CSS2DObject(el);
  obj.center.set(0, 0.5);
  return obj;
}

function register(id, scale, data, anchor, { visR = 0.5, focusDist = 10, labelText, labelCls = '', labelOffset = new V3(0, 0, 0) } = {}) {
  const label = makeLabel(labelText ?? data.name, id, labelCls);
  label.position.copy(labelOffset);
  anchor.add(label);
  objects.set(id, { id, scale, data, anchor, visR, focusDist, label });
}

// ================================================================ SOLAR SYSTEM
const solar = new THREE.Group();
groups['solar-system'] = solar;
scene.add(solar);
const orbitR = (a) => 6 + 16 * Math.sqrt(a);
const visRadius = (km) => 0.25 + 0.6 * Math.log10(km / 1000 + 1);

const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(3, 64, 32), new THREE.MeshBasicMaterial({ map: sunTexture() }));
solar.add(sunMesh);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,240,200,1)', 'rgba(255,170,60,0.35)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
sunGlow.scale.set(26, 26, 1);
solar.add(sunGlow);
solar.add(new THREE.PointLight(0xfff2dd, 2.6, 0, 0));
register('sun', 'solar-system', SUN, sunMesh, { visR: 3, focusDist: 16, labelOffset: new V3(3.3, 0, 0), labelCls: 'label-star' });

const planetState = [];
const ringTex = ringTexture();
const tiltedUp = new V3(0, 1, 0);

for (const p of PLANETS) {
  const r = orbitR(p.a);
  const vr = visRadius(p.radiusKm);
  const plane = new THREE.Group();
  if (p.inclination) plane.rotation.x = p.inclination * DEG;
  solar.add(plane);

  // orbit path
  const pts = [];
  for (let i = 0; i <= 256; i++) { const t = (i / 256) * Math.PI * 2; pts.push(new V3(Math.cos(t) * r, 0, -Math.sin(t) * r)); }
  const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x7fa6d9, transparent: true, opacity: 0.22 }));
  plane.add(orbit);

  const carrier = new THREE.Group();
  plane.add(carrier);
  const holder = new THREE.Group();
  holder.rotation.z = p.tilt * DEG;
  carrier.add(holder);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(vr, 48, 24),
    new THREE.MeshStandardMaterial({ map: planetTexture(p.texture), roughness: 1, metalness: 0 }),
  );
  holder.add(mesh);

  if (p.rings) {
    const inner = vr * 1.25, outer = vr * 2.35;
    const geo = new THREE.RingGeometry(inner, outer, 128, 1);
    const uv = geo.attributes.uv, posA = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const d = Math.hypot(posA.getX(i), posA.getY(i));
      uv.setXY(i, (d - inner) / (outer - inner), 0.5);
    }
    const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.9 }));
    ring.rotation.x = -Math.PI / 2;
    holder.add(ring);
  }

  register(p.id, 'solar-system', p, carrier, {
    visR: vr, focusDist: vr * (p.rings ? 9 : 7) + 1.5,
    labelOffset: new V3(vr + 0.25, 0, 0), labelCls: p.id === 'pluto' ? 'label-minor' : '',
  });
  planetState.push({ p, r, carrier, mesh, orbit });

  if (p.id === 'earth') {
    const moonPivot = new THREE.Group();
    carrier.add(moonPivot);
    const moonCarrier = new THREE.Group();
    moonCarrier.position.set(1.7, 0, 0);
    moonPivot.add(moonCarrier);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 16), new THREE.MeshStandardMaterial({ map: planetTexture({ type: 'rocky', base: '#bdbab5', accent: '#77736e', seed: 31 }), roughness: 1 }));
    moonCarrier.add(moon);
    register('moon', 'solar-system', MOON, moonCarrier, { visR: 0.21, focusDist: 4, labelOffset: new V3(0.3, 0, 0), labelCls: 'label-minor label-moon' });
    planetState.moon = { pivot: moonPivot };
  }
}

function makeBelt(inner, outer, count, color, size, seed, thick) {
  const rand = mulberry32(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const rr = inner + (outer - inner) * (0.5 + (rand() + rand() + rand() - 1.5) / 1.5 * 0.5 + 0.0);
    const t = rand() * Math.PI * 2;
    pos[i * 3] = Math.cos(t) * rr; pos[i * 3 + 1] = (rand() - 0.5) * thick; pos[i * 3 + 2] = Math.sin(t) * rr;
    const b = 0.35 + rand() * 0.65;
    col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return clampPoints(new THREE.Points(geo, new THREE.PointsMaterial({ size, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), 1, 4);
}
const beltObjs = [];
BELTS.forEach((b, i) => {
  const inner = orbitR(b.inner), outer = orbitR(b.outer);
  const pts = makeBelt(inner, outer, i === 0 ? 2600 : 4200, i === 0 ? '#b8a68c' : '#8fb4d8', i === 0 ? 0.16 : 0.32, 50 + i, i === 0 ? 0.6 : 3);
  solar.add(pts);
  beltObjs.push({ pts, speed: i === 0 ? 0.004 : 0.0008 });
  const anchor = new THREE.Object3D();
  const ang = i === 0 ? 2.4 : 3.9;
  const mid = (inner + outer) / 2;
  anchor.position.set(Math.cos(ang) * mid, 0, Math.sin(ang) * mid);
  solar.add(anchor);
  register(b.id, 'solar-system', b, anchor, { visR: (outer - inner) / 2, focusDist: i === 0 ? 18 : 45, labelCls: 'label-region' });
});

// ================================================================ MILKY WAY  (1 unit = 1,000 ly)
const milky = new THREE.Group();
groups['milky-way'] = milky;
scene.add(milky);
const MW = { radius: 50, arms: 4, k: 2.6, r0: 5 };
const SUN_R = 26.7;
// Put the Sun midway (in log-radius) between arm 1 (Sagittarius, inside) and arm 0 (Perseus, outside).
const SUN_ANG = Math.PI / 2 + MW.k * Math.log(SUN_R / MW.r0) - Math.PI / 4;
const polar = (r, a, y = 0) => new V3(Math.cos(a) * r, y, Math.sin(a) * r);

const mwStars = clampPoints(makeSpiralGalaxy({
  count: isSmall ? 40000 : 70000, ...MW, armWeights: [1.5, 0.8, 1.5, 0.8], spread: 0.2,
  bulgeFrac: 0.14, bar: 2.6, barAngle: 0.45, thickness: 0.022, interarm: 0.16, size: 0.32, seed: 7,
  colors: { core: '#ffd7a1', arm: '#a9c8ff', outer: '#7d98e0', hii: '#ff8db5' },
}, sprite), 1.1, 6);
milky.add(mwStars);
// soft nebulous haze layer
const mwHaze = clampPoints(makeSpiralGalaxy({
  count: 4000, ...MW, armWeights: [1.5, 0.8, 1.5, 0.8], spread: 0.32, bulgeFrac: 0.25, bar: 2.6, barAngle: 0.45,
  thickness: 0.02, interarm: 0.15, size: 4.5, seed: 8,
  colors: { core: '#3a2a18', arm: '#16223d', outer: '#0e1630', hii: '#3a1424' },
}, sprite), 2, 90);
milky.add(mwHaze);
// Orion Spur — a short spur of stars around the Sun
{
  const rand = mulberry32(99);
  const n = 700, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = (rand() - 0.5) * 0.5;
    const r = SUN_R + t * 10 + (rand() - 0.5) * 3;
    const a = SUN_ANG + t * 0.55 + (rand() - 0.5) * 0.12;
    const p = polar(r, a, (rand() - 0.5) * 0.6);
    pos.set([p.x, p.y, p.z], i * 3);
    const b = 0.4 + rand() * 0.5;
    col.set([0.7 * b, 0.8 * b, 1 * b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  milky.add(clampPoints(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.3, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), 1.1, 6));
}
const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,235,200,0.9)', 'rgba(255,180,110,0.25)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
coreGlow.scale.set(34, 34, 1);
milky.add(coreGlow);

const mwAnchor = (pos) => { const o = new THREE.Object3D(); o.position.copy(pos); milky.add(o); return o; };
const armPos = (arm, r) => polar(r, armAngle(r, arm, MW));
// Sun marker with a pulsing ring
const sunMwAnchor = mwAnchor(polar(SUN_R, SUN_ANG));
const sunMarker = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,210,120,0.6)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
sunMarker.scale.set(2.2, 2.2, 1);
sunMwAnchor.add(sunMarker);
const pulse = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 64), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
pulse.rotation.x = -Math.PI / 2;
sunMwAnchor.add(pulse);

const mwPositions = {
  'sgr-a': new V3(0, 0, 0),
  'sun-mw': polar(SUN_R, SUN_ANG),
  'perseus-arm': polar(5 * Math.exp((SUN_ANG + 0.5) / MW.k), SUN_ANG + 0.5),
  'sagittarius-arm': polar(5 * Math.exp((SUN_ANG - 0.6 - Math.PI / 2) / MW.k), SUN_ANG - 0.6),
  'scutum-arm': armPos(2, 21),
  'norma-arm': armPos(3, 31),
};
for (const poi of MILKY_WAY_POIS) {
  const a = poi.id === 'sun-mw' ? sunMwAnchor : mwAnchor(mwPositions[poi.id]);
  const isArm = poi.id.endsWith('-arm');
  register(poi.id, 'milky-way', poi, a, {
    visR: isArm ? 4 : 1, focusDist: poi.id === 'sgr-a' ? 22 : poi.id === 'sun-mw' ? 14 : 34,
    labelOffset: new V3(isArm ? 0 : 1.2, 0, 0), labelCls: isArm ? 'label-region' : poi.id === 'sun-mw' ? 'label-here' : 'label-star',
  });
}

// ================================================================ LOCAL GROUP  (1 unit = 10,000 ly)
const local = new THREE.Group();
groups['local-group'] = local;
scene.add(local);
const lgPos = {
  'milky-way': new V3(0, 0, 0),
  andromeda: new V3(0.93, 0.15, -0.34).normalize().multiplyScalar(250),
  lmc: new V3(-0.55, -0.7, 0.45).normalize().multiplyScalar(16),
  smc: new V3(-0.35, -0.75, 0.56).normalize().multiplyScalar(20),
};
// M33: ~2.7 Mly from us and ~0.75 Mly from M31 -> offset almost perpendicular to the M31 direction.
{
  const u = lgPos.andromeda.clone().normalize();
  const w = new V3(0, -1, 0).addScaledVector(u, u.y).normalize();
  const cos = (270 ** 2 - 250 ** 2 - 75 ** 2) / (2 * 250 * 75);
  lgPos.triangulum = lgPos.andromeda.clone().add(u.multiplyScalar(cos * 75).addScaledVector(w, Math.sqrt(1 - cos * cos) * 75));
}

function lgGalaxy(points, pos, rot = [0, 0, 0], glowSize = 12, glowColor = 'rgba(200,215,255,0.5)') {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.set(...rot);
  g.add(points);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,245,230,0.75)', glowColor), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  glow.scale.set(glowSize, glowSize, 1);
  const holder = new THREE.Group();
  holder.position.copy(pos);
  holder.add(glow);
  local.add(g, holder);
  return holder;
}
const lgAnchors = {
  'milky-way': lgGalaxy(clampPoints(makeSpiralGalaxy({ count: 9000, radius: 5, arms: 4, k: 2.6, r0: 0.5, armWeights: [1.5, 0.8, 1.5, 0.8], bar: 2.6, barAngle: 0.45, size: 0.06, seed: 21, thickness: 0.03 }, sprite), 1.1, 5), lgPos['milky-way'], [0, 0, 0], 9),
  andromeda: lgGalaxy(clampPoints(makeSpiralGalaxy({ count: 14000, radius: 8, arms: 2, k: 3.4, r0: 1, spread: 0.35, bulgeFrac: 0.22, size: 0.08, seed: 22, thickness: 0.03, colors: { core: '#ffe0b0', arm: '#b8ccff', outer: '#8aa2e6', hii: '#ff9cc0' } }, sprite), 1.1, 5), lgPos.andromeda, [1.25, 0.3, 0.6], 15),
  triangulum: lgGalaxy(clampPoints(makeSpiralGalaxy({ count: 5000, radius: 3, arms: 2, k: 2, r0: 0.3, spread: 0.5, bulgeFrac: 0.08, size: 0.06, seed: 23, interarm: 0.35, colors: { core: '#ffe8c8', arm: '#a8c6ff', outer: '#90a8ee', hii: '#ff90b8' } }, sprite), 1.1, 5), lgPos.triangulum, [0.95, -0.4, 0.2], 7),
  lmc: lgGalaxy(clampPoints(makeIrregularGalaxy({ count: 2200, radius: 0.8, seed: 24, size: 0.04 }, sprite), 1, 4), lgPos.lmc, [0.3, 0.2, 0], 3.2),
  smc: lgGalaxy(clampPoints(makeIrregularGalaxy({ count: 1200, radius: 0.45, seed: 25, size: 0.04 }, sprite), 1, 4), lgPos.smc, [0.6, 0, 0.3], 2.2),
};
// dwarf galaxies (unlabelled)
{
  const rand = mulberry32(77);
  const hosts = [[lgPos['milky-way'], 30, 14], [lgPos.andromeda, 40, 18], [lgPos.andromeda.clone().multiplyScalar(0.5), 260, 12]];
  for (const [c, spread, n] of hosts) {
    for (let i = 0; i < n; i++) {
      const p = new V3(rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5).normalize().multiplyScalar(spread * (0.35 + rand() * 0.65)).add(c);
      if (p.distanceTo(lgPos['milky-way']) < 9 || p.distanceTo(lgPos.andromeda) < 12) continue;
      const pts = clampPoints(makeIrregularGalaxy({ count: 90, radius: 0.35 + rand() * 0.4, seed: 100 + i * 7 + spread, size: 0.04, color: '#6c7290' }, sprite), 1, 3);
      pts.position.copy(p);
      local.add(pts);
    }
  }
}
// distance line Milky Way → Andromeda
{
  const geo = new THREE.BufferGeometry().setFromPoints([lgPos['milky-way'], lgPos.andromeda]);
  const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0x8fb0e8, dashSize: 4, gapSize: 3, transparent: true, opacity: 0.45 }));
  line.computeLineDistances();
  local.add(line);
  const mid = new THREE.Object3D();
  mid.position.copy(lgPos.andromeda).multiplyScalar(0.5);
  const el = document.createElement('div');
  el.className = 'distance-tag';
  el.textContent = '≈ 2.5 million light-years';
  const tag = new CSS2DObject(el);
  mid.add(tag);
  local.add(mid);
}
const lgFocus = { 'milky-way': 30, andromeda: 42, triangulum: 18, lmc: 7, smc: 6 };
for (const g of LOCAL_GROUP) {
  register(g.id, 'local-group', g, lgAnchors[g.id], {
    visR: g.id === 'andromeda' ? 8 : g.id === 'milky-way' ? 5 : 2, focusDist: lgFocus[g.id],
    labelOffset: new V3(g.id === 'andromeda' ? 6 : g.id === 'milky-way' ? 4 : g.id === 'triangulum' ? 2.5 : 0.8, 0, 0), labelCls: g.id === 'milky-way' ? 'label-here' : ['lmc', 'smc'].includes(g.id) ? 'label-minor' : '',
  });
}

// ================================================================ scales & camera presets
const SOLAR_INFO = {
  id: 'solar-info', name: 'The Solar System', kind: 'Our planetary system',
  stats: [['Age', '≈ 4.6 billion years'], ['Planets', '8'], ['Dwarf planets (IAU)', '5'], ['Neptune\'s orbit', '≈ 60 AU across']],
  facts: ['Everything here formed from one collapsing cloud of gas and dust.', 'Light from the Sun takes about 4 hours to reach Neptune.'],
};
const OVERVIEW = { 'solar-system': SOLAR_INFO, 'milky-way': MILKY_WAY_INFO, 'local-group': LOCAL_GROUP_INFO };
// frame the Milky Way–Andromeda line side-on, with Triangulum below it
const lgMid = lgPos.andromeda.clone().multiplyScalar(0.6).add(new V3(0, -18, 0));
const lgSide = new V3(-lgPos.andromeda.z, 0, lgPos.andromeda.x).normalize();
const PRESETS = {
  'solar-system': { target: new V3(0, 0, 0), cam: new V3(0, 58, 112), min: 1.5, max: 520 },
  'milky-way': { target: new V3(0, 0, 0), cam: new V3(-6, 50, 60), min: 3, max: 420 },
  'local-group': { target: lgMid, cam: lgMid.clone().addScaledVector(lgSide, 255).add(new V3(0, 120, 0)), min: 3, max: 1600,
    // portrait: look along the line from behind the Milky Way so it runs up the screen
    portraitCam: lgMid.clone().addScaledVector(lgPos.andromeda.clone().normalize(), -260).add(new V3(0, 560, 0)) },
};

let activeScale = null;
let selectedId = null;
let flight = null;
let follow = null;

// wide scenes are framed for landscape; pull back on portrait screens
const fitFactor = () => (camera.aspect < 1 ? Math.min(2.4, 1 / camera.aspect) : 1);

function presetOffset(pr) {
  if (camera.aspect < 1 && pr.portraitCam) return pr.portraitCam.clone().sub(pr.target);
  return pr.cam.clone().sub(pr.target).multiplyScalar(fitFactor());
}

function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

function startFlight(getPos, camOffset, { dur = 1.5, fromCam = camera.position.clone(), fromTarget = controls.target.clone(), thenFollow = false } = {}) {
  flight = { getPos, camOffset, dur, t: 0, fromCam, fromTarget, thenFollow };
  controls.enabled = false;
  follow = null;
}

const fade = document.getElementById('fade');
function setScale(id, { instant = false } = {}) {
  if (!groups[id] || id === activeScale) return;
  const doSwap = () => {
    activeScale = id;
    for (const [k, g] of Object.entries(groups)) g.visible = k === id;
    const pr = PRESETS[id];
    controls.minDistance = pr.min; controls.maxDistance = pr.max;
    const offset = presetOffset(pr);
    camera.position.copy(pr.target).add(offset.clone().multiplyScalar(2.4));
    controls.target.copy(pr.target);
    selectedId = null;
    startFlight(() => pr.target, offset, { dur: 2.2 });
    renderUI();
    if (location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
    fade.classList.remove('on');
  };
  if (instant || activeScale === null) doSwap();
  else { fade.classList.add('on'); setTimeout(doSwap, 380); }
}

function select(id) {
  const o = objects.get(id);
  if (!o) return;
  if (o.scale !== activeScale) return;
  selectedId = id;
  const getPos = (v = new V3()) => o.anchor.getWorldPosition(v);
  const target = getPos();
  let dir = camera.position.clone().sub(controls.target);
  if (dir.lengthSq() < 1e-6) dir.set(0, 1, 1);
  dir.normalize();
  if (dir.y < 0.3) { dir.y = 0.3; dir.normalize(); }
  if (id === 'sun' || id === 'sgr-a') dir.set(0.25, 0.45, 1).normalize();
  startFlight(getPos, dir.multiplyScalar(o.focusDist * Math.sqrt(fitFactor())), { dur: Math.min(2.2, 1 + camera.position.distanceTo(target) / 300), thenFollow: true });
  renderUI();
}

function deselect(flyHome = false) {
  selectedId = null;
  follow = null;
  if (flyHome) {
    const pr = PRESETS[activeScale];
    startFlight(() => pr.target, presetOffset(pr), { dur: 1.6 });
  }
  renderUI();
}

// ================================================================ time
const J2000 = Date.UTC(2000, 0, 1, 12);
const daysNow = () => (Date.now() - J2000) / 86400000;
let simDays = daysNow();
let playing = true;
const SPEEDS = [
  { label: '1 day/s', v: 1 }, { label: '1 week/s', v: 7 }, { label: '1 month/s', v: 30.44 }, { label: '1 year/s', v: 365.25 },
];
let speed = SPEEDS[1].v;
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function updatePlanets(dt) {
  for (const s of planetState) {
    // Heliocentric longitude from the JPL approximate-elements ephemeris (see astro/ephemeris.js).
    // Orbits are drawn as circles in the plane of the ecliptic; only the angular position is real.
    const h = helio(s.p.id, 2451545.0 + simDays);
    const ang = Math.atan2(h.y, h.x);
    s.carrier.position.set(Math.cos(ang) * s.r, 0, -Math.sin(ang) * s.r);
    s.mesh.rotation.y += dt * (s.p.tilt > 90 ? -0.25 : 0.35);
  }
  if (planetState.moon) planetState.moon.pivot.rotation.y = ((360 * simDays) / MOON.periodDays) * DEG;
  sunMesh.rotation.y += dt * 0.03;
}

// ================================================================ UI
const $ = (s) => document.querySelector(s);
const ui = {
  tabs: $('#scale-tabs'), caption: $('#scale-caption'), list: $('#object-list'), info: $('#info'),
  time: $('#time'), date: $('#sim-date'), play: $('#play'), speeds: $('#speeds'), today: $('#today'),
  listToggle: $('#list-toggle'), sidebar: $('#sidebar'), help: $('#help'), helpBtn: $('#help-btn'),
};

SCALES.forEach((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tab';
  b.dataset.id = s.id;
  b.innerHTML = `<span class="tab-n">${i + 1}</span>${s.label}`;
  b.addEventListener('click', () => setScale(s.id));
  ui.tabs.appendChild(b);
});
SPEEDS.forEach((s) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.textContent = s.label;
  b.addEventListener('click', () => { speed = s.v; playing = true; renderTime(); });
  ui.speeds.appendChild(b);
});
ui.play.addEventListener('click', () => { playing = !playing; renderTime(); });
ui.today.addEventListener('click', () => { simDays = daysNow(); renderTime(); });
ui.listToggle.addEventListener('click', () => ui.sidebar.classList.toggle('open'));
ui.helpBtn.addEventListener('click', () => ui.help.classList.toggle('open'));
ui.help.addEventListener('click', (e) => { if (e.target === ui.help || e.target.closest('[data-close]')) ui.help.classList.remove('open'); });

function renderTime() {
  ui.play.textContent = playing ? '❚❚' : '▶';
  ui.play.setAttribute('aria-label', playing ? 'Pause time' : 'Play time');
  [...ui.speeds.children].forEach((b, i) => b.classList.toggle('active', playing && SPEEDS[i].v === speed));
}

function infoHTML(d, isOverview) {
  const stats = d.stats.map(([k, v]) => `<div class="stat"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const facts = d.facts.map((f) => `<li>${f}</li>`).join('');
  return `
    <div class="info-head">
      <div>
        <p class="kind">${d.kind}</p>
        <h2>${d.name}</h2>
      </div>
      ${isOverview ? '' : '<button class="icon-btn" id="close-info" type="button" aria-label="Back to overview">✕</button>'}
    </div>
    <dl class="stats">${stats}</dl>
    <ul class="facts">${facts}</ul>
    ${isOverview ? '<p class="hint">Pick an object from the list, or click a label to fly there.</p>' : '<button class="ghost-btn" id="overview-btn" type="button">← Back to overview</button>'}`;
}

function renderUI() {
  const scale = SCALES.find((s) => s.id === activeScale);
  [...ui.tabs.children].forEach((b) => b.classList.toggle('active', b.dataset.id === activeScale));
  ui.caption.textContent = scale.caption;
  ui.time.hidden = activeScale !== 'solar-system';

  ui.list.innerHTML = '';
  for (const o of objects.values()) {
    if (o.scale !== activeScale) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-item' + (o.id === selectedId ? ' active' : '');
    b.innerHTML = `<span class="li-name">${o.data.name}</span><span class="li-kind">${o.data.kind.split('·')[0].trim()}</span>`;
    b.addEventListener('click', () => { select(o.id); ui.sidebar.classList.remove('open'); });
    ui.list.appendChild(b);
  }
  for (const o of objects.values()) o.label.element.classList.toggle('selected', o.id === selectedId);
  for (const s of planetState) s.orbit.material.opacity = s.p.id === selectedId ? 0.7 : 0.22;

  const sel = selectedId && objects.get(selectedId);
  ui.info.innerHTML = infoHTML(sel ? sel.data : OVERVIEW[activeScale], !sel);
  ui.info.classList.toggle('has-selection', !!sel);
  $('#close-info')?.addEventListener('click', () => deselect(false));
  $('#overview-btn')?.addEventListener('click', () => deselect(true));
}

// ---------------------------------------------------------------- picking (screen-space)
const tmp = new V3();
function pickAt(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  const fovScale = rect.height / 2 / Math.tan((camera.fov * DEG) / 2);
  let best = null, bestD = Infinity;
  for (const o of objects.values()) {
    if (o.scale !== activeScale) continue;
    o.anchor.getWorldPosition(tmp);
    const dist = tmp.distanceTo(camera.position);
    tmp.project(camera);
    if (tmp.z < -1 || tmp.z > 1) continue;
    const sx = (tmp.x * 0.5 + 0.5) * rect.width + rect.left, sy = (-tmp.y * 0.5 + 0.5) * rect.height + rect.top;
    const d = Math.hypot(sx - clientX, sy - clientY);
    const pxR = (o.visR / dist) * fovScale;
    const thresh = o.data.inner ? 0 : Math.max(16, pxR + 6); // regions are picked via label/list only
    if (d < thresh && d < bestD) { best = o; bestD = d; }
  }
  return best;
}
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 5) return;
  const hit = pickAt(e.clientX, e.clientY);
  if (hit) select(hit.id);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  renderer.domElement.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
});

// user grabbing the view cancels an in-progress flight
controls.addEventListener('start', () => { if (flight) { flight = null; controls.enabled = true; } });

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [role=dialog].open')) return;
  const s = SCALES.find((x) => x.key === e.key);
  if (!active) return;
  if (s) setScale(s.id);
  else if (e.key === ' ' && activeScale === 'solar-system') { e.preventDefault(); playing = !playing; renderTime(); }
  else if (e.key === 'Escape') { if (ui.help.classList.contains('open')) ui.help.classList.remove('open'); else if (selectedId) deselect(true); }
});
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (groups[id]) setScale(id); });

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  // Shift the view so the subject sits in the free space beside (desktop)
  // or above (mobile) the info panel instead of underneath it.
  if (w > 900) camera.setViewOffset(w, h, 60, 0, w, h);
  else camera.setViewOffset(w, h, 0, Math.round(h * 0.17), w, h);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// ---------------------------------------------------------------- intro
let started = true;
let active = true;
let running = false;

// ---------------------------------------------------------------- loop
const timer = new THREE.Timer();
timer.connect(document);
const moonLabel = objects.get('moon').label;
const earthAnchor = objects.get('earth').anchor;
const lmcLabel = objects.get('lmc').label, smcLabel = objects.get('smc').label;

function tick(ts) {
  timer.update(ts);
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();

  if (playing && started && activeScale === 'solar-system') {
    simDays += dt * speed;
    if (Math.floor(t * 4) !== tick.lastDateTick) { tick.lastDateTick = Math.floor(t * 4); ui.date.textContent = dateFmt.format(new Date(J2000 + simDays * 86400000)); }
  }
  updatePlanets(dt);
  for (const b of beltObjs) b.pts.rotation.y += dt * b.speed * (playing ? Math.min(speed, 60) / 7 : 0);
  pulse.scale.setScalar(1 + (t % 2) * 1.2);
  pulse.material.opacity = 0.8 * (1 - (t % 2) / 2);
  if (activeScale === 'milky-way') milky.rotation.y += dt * 0.004;

  if (flight) {
    flight.t += dt / flight.dur;
    const e = easeInOut(Math.min(1, flight.t));
    const p = flight.getPos(new V3());
    camera.position.lerpVectors(flight.fromCam, p.clone().add(flight.camOffset), e);
    controls.target.lerpVectors(flight.fromTarget, p, e);
    camera.lookAt(controls.target);
    if (flight.t >= 1) {
      follow = flight.thenFollow ? { getPos: flight.getPos, last: p.clone() } : null;
      flight = null;
      controls.enabled = true;
    }
  } else if (follow) {
    const p = follow.getPos(new V3());
    const d = p.clone().sub(follow.last);
    camera.position.add(d);
    controls.target.add(d);
    follow.last.copy(p);
  }
  if (!flight) controls.update();

  // declutter: Moon label only when close to Earth
  moonLabel.visible = camera.position.distanceTo(earthAnchor.getWorldPosition(tmp)) < 22 || selectedId === 'moon';
  // declutter: Magellanic Cloud labels only once you're near the Milky Way
  const nearMW = camera.position.distanceTo(lgPos['milky-way']) < 300 || ['lmc', 'smc'].includes(selectedId);
  lmcLabel.visible = smcLabel.visible = nearMW;
  starfield.position.copy(camera.position);

  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  if (active) requestAnimationFrame(tick); else running = false;
}

// ---------------------------------------------------------------- boot
onResize();
const startHash = location.hash.slice(1);
setScale(groups[startHash] ? startHash : 'solar-system', { instant: true });
renderTime();
ui.date.textContent = dateFmt.format(new Date(J2000 + simDays * 86400000));
document.body.classList.add('ready');
running = true;
tick();

// ---------------------------------------------------------------- API for the app shell
export const api = {
  SCALES,
  has: (id) => objects.has(id),
  scaleOf: (id) => objects.get(id)?.scale,
  setScale, select, deselect,
  get scale() { return activeScale; },
  get selected() { return selectedId; },
  goTo(id) {
    const o = objects.get(id);
    if (!o) return false;
    if (o.scale !== activeScale) { setScale(o.scale); setTimeout(() => select(id), 900); } else select(id);
    return true;
  },
  getState() { return { scale: activeScale, sel: selectedId, cam: camera.position.toArray(), tgt: controls.target.toArray() }; },
  restoreState(st) {
    if (!st) return;
    if (st.scale !== activeScale) setScale(st.scale, { instant: true });
    flight = null; follow = null; controls.enabled = true;
    camera.position.fromArray(st.cam); controls.target.fromArray(st.tgt);
    selectedId = st.sel; controls.update(); renderUI();
    if (st.sel && objects.get(st.sel)) { const o = objects.get(st.sel); follow = { getPos: (v = new V3()) => o.anchor.getWorldPosition(v), last: o.anchor.getWorldPosition(new V3()) }; }
  },
  setActive(v) { active = v; if (v && !running) { running = true; timer.update(performance.now()); requestAnimationFrame(tick); } },
  resetTimeToNow() { simDays = daysNow(); renderTime(); },
  resize: onResize,
};
