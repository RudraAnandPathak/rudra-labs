// OrbitWatch globe: three.js scene with a real day/night terminator, atmosphere,
// a points cloud for every tracked object, and the selected object's orbit.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geoToScene } from './lib/orbit.js';

const EARTH_VS = /* glsl */`
varying vec2 vUv; varying vec3 vNormalW;
void main(){ vUv = uv; vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const EARTH_FS = /* glsl */`
uniform sampler2D uDay; uniform sampler2D uNight; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vNormalW;
void main(){
  float d = dot(normalize(vNormalW), normalize(uSun));
  float dayMix = smoothstep(-0.12, 0.18, d);
  vec3 day = texture2D(uDay, vUv).rgb * (0.55 + 0.75 * max(d, 0.0));
  vec3 night = texture2D(uNight, vUv).rgb * vec3(1.15, 0.95, 0.75) * 1.4 + vec3(0.012,0.018,0.05);
  vec3 col = mix(night, day, dayMix);
  float rim = smoothstep(-0.06, 0.02, d) * (1.0 - smoothstep(0.02, 0.12, d));
  col += vec3(1.0, 0.6, 0.3) * rim * 0.06 * (1.0 - dayMix * 0.5); // warm dusk band along the terminator
  gl_FragColor = vec4(col, 1.0);
}`;
const ATMO_VS = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv; }`;
const ATMO_FS = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(max(0.0, 0.92 - abs(dot(vN, vV))), 4.0); gl_FragColor = vec4(0.42, 0.66, 1.0, 1.0) * f * 1.6; }`;
const PTS_VS = /* glsl */`
attribute vec3 aPrev; attribute vec3 aColor; attribute float aSize;
uniform float uMix; uniform float uScale; varying vec3 vColor; varying float vSize;
void main(){
  vec3 p = mix(aPrev, position, uMix);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vColor = aColor; vSize = aSize;
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const PTS_FS = /* glsl */`
varying vec3 vColor; varying float vSize;
void main(){
  if (vSize <= 0.0) discard;
  vec2 c = gl_PointCoord - 0.5; float r = length(c);
  if (r > 0.5) discard;
  float a = smoothstep(0.5, 0.1, r);
  gl_FragColor = vec4(vColor * (1.0 + 0.6 * smoothstep(0.25, 0.0, r)), a);
}`;

export function createGlobe(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x060a1c);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 200);
  { const p = geoToScene(18, 80, 0); camera.position.set(p.x, p.y, p.z).normalize().multiplyScalar(3.6); } // open over India

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 1.25;
  controls.maxDistance = 14;
  controls.rotateSpeed = 0.45;
  controls.zoomSpeed = 0.7;

  // Stars
  {
    const n = 2600; const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1; const th = Math.random() * Math.PI * 2; const r = 60;
      const s = Math.sqrt(1 - u * u);
      pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb9c4ff, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false })));
  }

  // Earth
  const loader = new THREE.TextureLoader();
  const day = loader.load('/textures/earth-day.jpg');
  const night = loader.load('/textures/earth-night.jpg');
  for (const t of [day, night]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); }
  const earthUniforms = { uDay: { value: day }, uNight: { value: night }, uSun: { value: new THREE.Vector3(1, 0, 0) } };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 80), new THREE.ShaderMaterial({ uniforms: earthUniforms, vertexShader: EARTH_VS, fragmentShader: EARTH_FS }));
  scene.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.03, 96, 48), new THREE.ShaderMaterial({
    vertexShader: ATMO_VS, fragmentShader: ATMO_FS, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  scene.add(atmo);

  // Objects
  let count = 0;
  const ptsGeom = new THREE.BufferGeometry();
  const ptsMat = new THREE.ShaderMaterial({
    uniforms: { uMix: { value: 1 }, uScale: { value: 1 } },
    vertexShader: PTS_VS, fragmentShader: PTS_FS, transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(ptsGeom, ptsMat);
  points.frustumCulled = false;
  scene.add(points);
  let baseSize = new Float32Array(0);

  // Selection: orbit ring, ground track, pulse marker
  const amber = new THREE.Color('#ffb547');
  const ring = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: amber, transparent: true, opacity: 0.85 }));
  const track = new THREE.Group();
  const trackMat = new THREE.LineDashedMaterial({ color: amber, dashSize: 0.012, gapSize: 0.01, transparent: true, opacity: 0.55 });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.024, 40), new THREE.MeshBasicMaterial({ color: amber, transparent: true, side: THREE.DoubleSide, depthTest: false }));
  marker.renderOrder = 10;
  scene.add(ring, track, marker);
  ring.visible = marker.visible = false;

  // Observer pin
  const observer = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  observer.visible = false;
  scene.add(observer);

  let selected = -1;
  let flight = null;

  function resize() {
    const w = container.clientWidth; const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    ptsMat.uniforms.uScale.value = h * 0.011 * Math.min(renderer.getPixelRatio(), 2);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  function currentPos(i, out = new THREE.Vector3()) {
    const a = ptsGeom.getAttribute('aPrev'); const b = ptsGeom.getAttribute('position');
    const m = ptsMat.uniforms.uMix.value;
    return out.set(
      a.array[i * 3] + (b.array[i * 3] - a.array[i * 3]) * m,
      a.array[i * 3 + 1] + (b.array[i * 3 + 1] - a.array[i * 3 + 1]) * m,
      a.array[i * 3 + 2] + (b.array[i * 3 + 2] - a.array[i * 3 + 2]) * m,
    );
  }

  const api = {
    renderer, camera, controls,

    /** colors: Float32Array rgb per object; sizes: per-object base size */
    setObjects(colors, sizes) {
      count = colors.length / 3;
      const zeros = new Float32Array(count * 3);
      ptsGeom.setAttribute('position', new THREE.BufferAttribute(zeros, 3).setUsage(THREE.DynamicDrawUsage));
      ptsGeom.setAttribute('aPrev', new THREE.BufferAttribute(zeros.slice(), 3).setUsage(THREE.DynamicDrawUsage));
      ptsGeom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      baseSize = sizes;
      ptsGeom.setAttribute('aSize', new THREE.BufferAttribute(sizes.slice(), 1).setUsage(THREE.DynamicDrawUsage));
      ptsGeom.setDrawRange(0, count);
      selected = -1; ring.visible = marker.visible = false;
    },

    updateStyle(colors, sizes) {
      const c = ptsGeom.getAttribute('aColor'); if (!c) return;
      c.array.set(colors); c.needsUpdate = true; baseSize = sizes;
    },

    /** Shift the newest frame to "previous" and install a new one. */
    pushFrame(buffer, first) {
      const pos = ptsGeom.getAttribute('position'); const prev = ptsGeom.getAttribute('aPrev');
      if (!pos) return;
      const arr = new Float32Array(buffer);
      if (first) prev.array.set(arr); else prev.array.set(pos.array);
      pos.array.set(arr);
      pos.needsUpdate = true; prev.needsUpdate = true;
    },
    setMix(m) { ptsMat.uniforms.uMix.value = Math.max(0, Math.min(1, m)); },

    /** visible: Uint8Array (1 = show); highlight: Set of indices to enlarge */
    setVisibility(visible, highlight) {
      const s = ptsGeom.getAttribute('aSize'); if (!s) return;
      for (let i = 0; i < count; i++) {
        s.array[i] = visible[i] ? baseSize[i] * (highlight && highlight.has(i) ? 2.6 : 1) : 0;
      }
      s.needsUpdate = true;
    },

    setSun(dir) { earthUniforms.uSun.value.set(dir.x, dir.z, -dir.y); }, // ECF -> scene

    setObserver(lat, lon) {
      if (lat == null) { observer.visible = false; return; }
      const p = geoToScene(lat, lon, 8); observer.position.set(p.x, p.y, p.z); observer.visible = true;
    },

    select(index, ringPts, trackSegs) {
      selected = index;
      if (index < 0) { ring.visible = marker.visible = false; track.clear(); return; }
      ring.geometry.dispose();
      ring.geometry = new THREE.BufferGeometry().setFromPoints(ringPts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
      ring.visible = true; marker.visible = true;
      track.clear();
      for (const seg of trackSegs) {
        const pts = seg.map((g) => { const p = geoToScene(g.lat, g.lon, 6); return new THREE.Vector3(p.x, p.y, p.z); });
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), trackMat);
        line.computeLineDistances();
        track.add(line);
      }
    },
    updateRing(ringPts) {
      if (selected < 0) return;
      ring.geometry.dispose();
      ring.geometry = new THREE.BufferGeometry().setFromPoints(ringPts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    },

    /** Screen-space pick: nearest visible, Earth-unoccluded object within `radius` px. */
    pick(clientX, clientY, radius = 14) {
      const rect = renderer.domElement.getBoundingClientRect();
      const x = clientX - rect.left; const y = clientY - rect.top;
      const size = ptsGeom.getAttribute('aSize'); if (!size) return -1;
      const v = new THREE.Vector3(); const camPos = camera.position;
      let best = -1; let bestD = radius * radius;
      for (let i = 0; i < count; i++) {
        if (size.array[i] <= 0) continue;
        currentPos(i, v);
        if (v.lengthSq() < 1) continue;
        // occlusion: ray from camera to point hits the unit sphere first?
        const dir = v.clone().sub(camPos); const L = dir.length(); dir.divideScalar(L);
        const b = camPos.dot(dir); const c = camPos.lengthSq() - 1; const disc = b * b - c;
        if (disc > 0) { const tHit = -b - Math.sqrt(disc); if (tHit > 0 && tHit < L) continue; }
        v.project(camera);
        if (v.z > 1) continue;
        const sx = (v.x + 1) / 2 * rect.width; const sy = (1 - v.y) / 2 * rect.height;
        const d = (sx - x) ** 2 + (sy - y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    },

    /** Smoothly turn the camera to look at lat/lon (keeps distance unless given). */
    flyTo(lat, lon, distance) {
      const target = geoToScene(lat, lon, 0);
      const dist = distance ?? camera.position.length();
      const end = new THREE.Vector3(target.x, target.y, target.z).normalize().multiplyScalar(dist);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { camera.position.copy(end); return; }
      flight = { from: camera.position.clone(), to: end, t: 0 };
    },

    render(dt) {
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / 1.4);
        const k = flight.t < 0.5 ? 2 * flight.t * flight.t : 1 - (-2 * flight.t + 2) ** 2 / 2;
        const len = flight.from.length() + (flight.to.length() - flight.from.length()) * k;
        camera.position.copy(flight.from).normalize().lerp(flight.to.clone().normalize(), k).normalize().multiplyScalar(len);
        if (flight.t >= 1) flight = null;
      }
      if (selected >= 0) {
        const p = currentPos(selected);
        marker.position.copy(p);
        marker.lookAt(camera.position);
        const pulse = 1 + 0.25 * Math.sin(performance.now() / 260);
        const dist = camera.position.distanceTo(p);
        marker.scale.setScalar(pulse * dist * 0.6);
      }
      controls.update();
      renderer.render(scene, camera);
    },
    positionOf(i) { return currentPos(i); },
  };
  return api;
}
