// Web Worker: runs SGP4 for every loaded object off the main thread.
// Input:  { type: 'load', objects: OMM[] }   -> replies { type: 'loaded', count, failed }
//         { type: 'tick', time, id }         -> replies { type: 'positions', id, time, buffer }
// buffer is a Float32Array [x,y,z, ...] in scene units (Earth radius = 1, Earth-fixed
// frame). Failed/decayed objects stay at the origin, hidden inside the Earth.
import { gstime } from 'satellite.js';
import { satrecFromOMM, propagateEcf, ecfToScene } from './lib/orbit.js';

let satrecs = [];

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'load') {
    let failed = 0;
    satrecs = msg.objects.map((o) => {
      const r = satrecFromOMM(o);
      if (!r) failed++;
      return r;
    });
    self.postMessage({ type: 'loaded', count: satrecs.length, failed });
    return;
  }
  if (msg.type === 'tick') {
    const date = new Date(msg.time);
    const gmst = gstime(date);
    const out = new Float32Array(satrecs.length * 3); // zeros = hidden inside the Earth
    for (let i = 0; i < satrecs.length; i++) {
      const rec = satrecs[i];
      let ecf = null;
      try { ecf = rec ? propagateEcf(rec, date, gmst) : null; } catch { ecf = null; }
      if (!ecf) continue;
      const s = ecfToScene(ecf);
      if (Math.hypot(s.x, s.y, s.z) < 1) continue; // decayed
      out[i * 3] = s.x; out[i * 3 + 1] = s.y; out[i * 3 + 2] = s.z;
    }
    self.postMessage({ type: 'positions', id: msg.id, time: msg.time, buffer: out.buffer }, [out.buffer]);
  }
};
