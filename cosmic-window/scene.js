/* Cosmic Window — 3D scene layer: perspective starfield + hero planet.
 * Canvas 2D, no dependencies. Both loops pause when hidden or off-screen,
 * and render a single still frame when the visitor prefers reduced motion. */
"use strict";
(() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- shared pointer (smoothed, -1..1) ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  const nebula = document.querySelector(".nebula");
  function stepPointer() {
    pointer.x = lerp(pointer.x, pointer.tx, 0.06);
    pointer.y = lerp(pointer.y, pointer.ty, 0.06);
    if (nebula) {
      nebula.style.setProperty("--px", pointer.x.toFixed(3));
      nebula.style.setProperty("--py", pointer.y.toFixed(3));
    }
  }

  function glowSprite(r, g, b, size = 64) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    const h = size / 2;
    const gr = x.createRadialGradient(h, h, 0, h, h, h);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(0.18, `rgba(${r},${g},${b},.55)`);
    gr.addColorStop(0.5, `rgba(${r},${g},${b},.12)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, size, size);
    return c;
  }

  /* =====================================================================
   * Starfield: stars have real x/y/z and are perspective-projected.
   * Pointer movement shifts the camera (near stars move more = parallax),
   * and scrolling accelerates the stars toward you, stretching them into streaks.
   * ===================================================================== */
  function starfield() {
    const cvs = document.getElementById("starfield");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    const PALETTE = [
      { rgb: [255, 255, 255], w: 0.62 },
      { rgb: [186, 210, 255], w: 0.2 },
      { rgb: [255, 224, 190], w: 0.12 },
      { rgb: [255, 186, 160], w: 0.06 },
    ];
    for (const p of PALETTE) {
      p.css = `rgb(${p.rgb.join(",")})`;
      p.sprite = glowSprite(...p.rgb);
    }
    const pick = () => {
      let r = Math.random();
      for (const p of PALETTE) { if ((r -= p.w) <= 0) return p; }
      return PALETTE[0];
    };

    let W = 0, H = 0, S = 1, stars = [], raf = 0, last = 0, warp = 0, lastSY = scrollY;

    function spawn(s, far) {
      s.x = (Math.random() * 2 - 1) * 1.45;
      s.y = (Math.random() * 2 - 1) * 1.45;
      s.z = far ? 0.8 + Math.random() * 0.2 : 0.04 + Math.random() * 0.96;
      s.pal = pick();
      s.size = 0.55 + Math.random() * 0.9;
      s.big = Math.random() < 0.07;
      s.tw = 0.6 + Math.random() * 2.2;
      s.ph = Math.random() * TAU;
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cvs.width = Math.round(W * dpr);
      cvs.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.max(W, H) * 0.42;
      const n = clamp(Math.round((W * H) / 2300), 110, 820);
      while (stars.length < n) { const s = {}; spawn(s, false); stars.push(s); }
      stars.length = n;
      if (reduced) draw(0, 0, 0);
    }

    function draw(t, dt, speed) {
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      const camX = pointer.x * 0.09, camY = pointer.y * 0.07;
      const streak = warp > 0.07;
      for (const s of stars) {
        s.z -= speed * dt;
        if (s.z < 0.035) { spawn(s, true); continue; }
        const k = S / s.z;
        const sx = cx + (s.x - camX) * k;
        const sy = cy + (s.y - camY) * k;
        if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) { spawn(s, true); continue; }
        const near = 1 - s.z;
        const size = s.size * (0.5 + near * 1.9);
        const tw = reduced ? 1 : 0.78 + 0.22 * Math.sin(t * 0.001 * s.tw + s.ph);
        const a = clamp(0.16 + near * 1.3, 0, 1) * tw;
        if (streak) {
          const k2 = S / (s.z + speed * dt * 7);
          ctx.globalAlpha = a;
          ctx.strokeStyle = s.pal.css;
          ctx.lineWidth = Math.max(0.6, size * 0.9);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(cx + (s.x - camX) * k2, cy + (s.y - camY) * k2);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        } else if (s.big && size > 1.1) {
          const d = size * 9;
          ctx.globalAlpha = a * 0.85;
          ctx.drawImage(s.pal.sprite, sx - d / 2, sy - d / 2, d, d);
          if (size > 1.7) { // faint 4-point diffraction spikes on the nearest bright stars
            ctx.globalAlpha = a * 0.32;
            ctx.fillStyle = s.pal.css;
            const L = size * 7;
            ctx.fillRect(sx - L, sy - 0.4, L * 2, 0.8);
            ctx.fillRect(sx - 0.4, sy - L, 0.8, L * 2);
          }
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = s.pal.css;
          if (size > 1.3) { ctx.beginPath(); ctx.arc(sx, sy, size * 0.5, 0, TAU); ctx.fill(); }
          else ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      stepPointer();
      const dy = scrollY - lastSY;
      lastSY = scrollY;
      warp = lerp(warp, clamp(Math.abs(dy) / 36, 0, 1), 0.12);
      draw(t, dt, 0.026 + warp * 0.6);
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reduced) {
      raf = requestAnimationFrame(frame);
      document.addEventListener("visibilitychange", () => {
        cancelAnimationFrame(raf);
        if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
      });
    }
  }

  /* =====================================================================
   * Hero planet: a lit, banded gas giant with a tilted ring system and two
   * moons. Everything is depth-sorted (back ring -> back moons -> planet ->
   * front ring -> front moons) so the rings genuinely pass behind and in
   * front of the sphere. The pointer tilts the whole system.
   * ===================================================================== */
  function planet() {
    const cvs = document.getElementById("planet");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    let S = 0, visible = true, raf = 0;

    const BANDS = [
      [-1.0, .22, "rgba(120,50,40,.35)"], [-.78, .10, "rgba(255,214,170,.22)"],
      [-.62, .16, "rgba(150,70,45,.34)"], [-.40, .08, "rgba(255,230,190,.28)"],
      [-.28, .20, "rgba(190,100,60,.30)"], [-.02, .10, "rgba(255,225,185,.30)"],
      [.12, .18, "rgba(140,62,44,.34)"], [.36, .12, "rgba(255,205,160,.24)"],
      [.55, .20, "rgba(110,45,40,.38)"], [.80, .22, "rgba(90,35,38,.40)"],
    ].map(([y, h, c], i) => ({ y, h, c, ph: i * 1.7, sp: 0.6 + (i % 3) * 0.4 }));

    const RINGS = [ // [inner, outer, colour] as multiples of the planet radius
      [1.28, 1.40, "rgba(170,140,120,.20)"],
      [1.42, 1.52, "rgba(235,205,170,.48)"],
      [1.52, 1.62, "rgba(245,218,185,.70)"],
      [1.62, 1.72, "rgba(232,200,165,.54)"],
      [1.80, 2.02, "rgba(215,185,155,.46)"],
      [2.08, 2.14, "rgba(255,232,205,.34)"],
    ];
    const MOONS = [
      { a: 2.38, spd: 0.00021, ph: 0.6, r: 0.085, c: [206, 216, 255] },
      { a: 2.82, spd: -0.00012, ph: 2.9, r: 0.052, c: [255, 220, 184] },
    ];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = cvs.getBoundingClientRect();
      S = Math.max(220, Math.round(box.width));
      cvs.width = S * dpr; cvs.height = S * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw(0);
    }

    function ringHalf(cx, cy, R, rot, k, front) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath(); // the half-plane in front of (or behind) the planet
      ctx.rect(-S, front ? 0 : -S, S * 2, S);
      ctx.clip();
      for (const [a, b, col] of RINGS) {
        const ro = b * R, ri = a * R;
        ctx.beginPath();
        ctx.moveTo(ro, 0); ctx.ellipse(0, 0, ro, ro * k, 0, 0, TAU);
        ctx.moveTo(ri, 0); ctx.ellipse(0, 0, ri, ri * k, 0, 0, TAU);
        ctx.fillStyle = col;
        ctx.fill("evenodd");
      }
      ctx.restore();
    }

    function sphere(x, y, r, rgb, light = 1) {
      const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.4, r * 0.1, x, y, r * 1.05);
      g.addColorStop(0, `rgba(${rgb.map((v) => Math.min(255, v * 1.05)).join(",")},1)`);
      g.addColorStop(0.55, `rgba(${rgb.map((v) => v * 0.7 * light).join(",")},1)`);
      g.addColorStop(1, `rgba(${rgb.map((v) => v * 0.16).join(",")},1)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }

    function body(cx, cy, R, rot, t) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      const base = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
      base.addColorStop(0, "#c9774a"); base.addColorStop(0.5, "#f0b184"); base.addColorStop(1, "#a85a3d");
      ctx.fillStyle = base;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.translate(cx, cy);
      ctx.rotate(rot * 0.55);
      for (const b of BANDS) {
        const wob = reduced ? 0 : Math.sin(t * 0.0003 * b.sp + b.ph) * R * 0.014;
        ctx.fillStyle = b.c;
        ctx.fillRect(-R * 1.2, b.y * R + wob, R * 2.4, b.h * R);
      }
      // a storm that rotates across the disc and wraps round the limb
      const phase = t * 0.00014 + 0.4, depth = Math.cos(phase);
      if (depth > 0.04) {
        ctx.fillStyle = "rgba(255,238,214,.42)";
        ctx.beginPath();
        ctx.ellipse(Math.sin(phase) * R * 0.92, R * 0.34, R * 0.17 * depth, R * 0.075, 0, 0, TAU);
        ctx.fill();
      }
      ctx.rotate(-rot * 0.55);
      ctx.translate(-cx, -cy);
      const lg = ctx.createRadialGradient(cx - R * 0.46, cy - R * 0.5, R * 0.1, cx - R * 0.1, cy - R * 0.1, R * 1.28);
      lg.addColorStop(0, "rgba(255,240,220,.55)");
      lg.addColorStop(0.35, "rgba(255,200,150,0)");
      lg.addColorStop(0.7, "rgba(20,6,20,.55)");
      lg.addColorStop(1, "rgba(8,2,14,.93)");
      ctx.fillStyle = lg;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }

    function draw(t) {
      ctx.clearRect(0, 0, S, S);
      const cx = S / 2, cy = S / 2, R = S * 0.165;
      const px = reduced ? 0 : pointer.x, py = reduced ? 0 : pointer.y;
      const rot = -0.32 + px * 0.1;
      const k = 0.27 + py * 0.07 + (reduced ? 0 : Math.sin(t * 0.0004) * 0.012);

      const halo = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 3.3);
      halo.addColorStop(0, "rgba(255,140,80,.20)");
      halo.addColorStop(0.5, "rgba(150,110,255,.07)");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, S, S);

      const moons = MOONS.map((m) => {
        const th = m.ph + t * m.spd, rx = m.a * R, ry = rx * k;
        const lx = Math.cos(th) * rx, ly = Math.sin(th) * ry;
        return { m, depth: Math.sin(th), rx, ry,
          x: cx + lx * Math.cos(rot) - ly * Math.sin(rot),
          y: cy + lx * Math.sin(rot) + ly * Math.cos(rot) };
      });

      ctx.save(); // faint orbit paths
      ctx.strokeStyle = "rgba(170,190,255,.10)"; ctx.lineWidth = 1;
      for (const o of moons) {
        ctx.beginPath(); ctx.ellipse(cx, cy, o.rx, o.ry, rot, 0, TAU); ctx.stroke();
      }
      ctx.restore();

      const drawMoon = (o) => {
        const r = R * o.m.r * (1 + 0.3 * o.depth);
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r * 3.2);
        g.addColorStop(0, `rgba(${o.m.c.join(",")},.22)`); g.addColorStop(1, `rgba(${o.m.c.join(",")},0)`);
        ctx.fillStyle = g; ctx.fillRect(o.x - r * 3.2, o.y - r * 3.2, r * 6.4, r * 6.4);
        sphere(o.x, o.y, r, o.m.c);
      };

      ringHalf(cx, cy, R, rot, k, false);
      moons.filter((o) => o.depth < 0).forEach(drawMoon);
      body(cx, cy, R, rot, t);
      ringHalf(cx, cy, R, rot, k, true);
      moons.filter((o) => o.depth >= 0).forEach(drawMoon);
    }

    function loop(t) {
      if (!visible || document.hidden) { raf = 0; return; }
      draw(t);
      raf = requestAnimationFrame(loop);
    }
    const start = () => { if (!raf && !reduced) raf = requestAnimationFrame(loop); };

    resize();
    draw(0);
    window.addEventListener("resize", resize);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(cvs);
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
    start();
  }

  starfield();
  planet();
})();
