/* Cosmic Window — Asteroid Defender.
 * A small canvas arcade shooter. The falling rocks are this week's real near-Earth
 * asteroids from NASA's NeoWs feed (app.js hands them over as window.CosmicData):
 * a rock's size comes from its real diameter, its fall speed from its real velocity,
 * and "potentially hazardous" ones are red and worth double. No dependencies.
 *
 * Controls: mouse / finger, or ← → / A D. The ship fires automatically. P or Esc pauses.
 */
"use strict";
(() => {
  const cvs = document.getElementById("gameCanvas");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const ui = {
    wrap: $("gameWrap"), score: $("gScore"), best: $("gBest"), wave: $("gWave"), shields: $("gShields"),
    overlay: $("gameOverlay"), title: $("gameTitle"), text: $("gameText"), note: $("gameNote"),
    btn: $("gameBtn"), log: $("gLog"),
  };
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const fmt = (n, d = 0) => Number(n).toLocaleString(undefined, { maximumFractionDigits: d });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BEST_KEY = "cosmic-window:asteroid-defender-best";

  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* storage unavailable */ }

  function glow(r, g, b) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},.9)`); gr.addColorStop(0.4, `rgba(${r},${g},${b},.28)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
  }
  const SPR = { haz: glow(255, 92, 122), ship: glow(255, 140, 80), bolt: glow(150, 215, 255) };

  /* ---------- state ---------- */
  let W = 960, H = 600;
  let state = "idle"; // idle | playing | paused | over
  let g = null;
  let raf = 0, last = 0, visible = true;
  const keys = { left: false, right: false };
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() * 0.75 }));

  /* ---------- sizing ---------- */
  function layout() { // logical game size: landscape on wide screens, portrait on phones
    if (state === "playing") return;
    const w = ui.wrap.clientWidth;
    if (w < 560) { W = 480; H = 640; } else { W = 960; H = 600; }
    cvs.style.aspectRatio = `${W} / ${H}`;
  }
  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = cvs.clientWidth || W;
    const ch = cvs.clientHeight || Math.round((cw * H) / W);
    cvs.width = Math.round(cw * dpr); cvs.height = Math.round(ch * dpr);
    ctx.setTransform(cvs.width / W, 0, 0, cvs.height / H, 0, 0);
  }
  function relayout() { layout(); fit(); }

  /* ---------- asteroid source data ---------- */
  function pool() {
    const real = window.CosmicData?.asteroids;
    if (real && real.length) return real;
    return Array.from({ length: 8 }, (_, i) => ({
      name: `Practice rock ${i + 1}`, diaMax: rand(15, 320), diaMin: 10, speedKmh: rand(20000, 80000), hazardous: i % 5 === 0, missLd: 20,
    }));
  }
  function updateNote() {
    const n = window.CosmicData?.asteroids?.length || 0;
    ui.note.textContent = n
      ? `Loaded ${n} real asteroids from NASA's feed — the red ones are flagged potentially hazardous.`
      : "NASA's asteroid feed hasn't loaded, so you'll get practice rocks.";
  }
  document.addEventListener("cosmic:asteroids", () => { if (state === "idle") updateNote(); });

  /* ---------- game objects ---------- */
  function newGame() {
    return {
      score: 0, shields: 3, wave: 0, t: 0, banner: 0, shake: 0,
      ship: { x: W / 2, tx: W / 2, y: H - 70, cool: 0, inv: 0 },
      rocks: [], bullets: [], parts: [], queue: [], spawnT: 0,
      captured: 0, haz: 0, metres: 0, newBest: false,
    };
  }

  function makeRock(src, o = {}) {
    const dia = src.diaMax || 60;
    const r = o.r ?? clamp(11 + Math.sqrt(dia) * 1.7, 14, 54);
    const norm = clamp(((src.speedKmh || 40000) - 15000) / 75000, 0, 1);
    const vy = (60 + norm * 70) * (1 + 0.1 * (g.wave - 1));
    const hp = Math.max(1, Math.ceil(r / 15));
    return {
      src, fragment: !!o.fragment, name: src.name, haz: !!src.hazardous, r, hp, maxHp: hp,
      x: o.x ?? rand(r + 10, W - r - 10), y: o.y ?? -r - 6, vx: o.vx ?? rand(-22, 22), vy,
      rot: rand(0, TAU), spin: rand(-1.2, 1.2), flash: 0,
      verts: Array.from({ length: 10 }, (_, i) => ({ a: (i / 10) * TAU, k: 0.8 + Math.random() * 0.35 })),
      craters: Array.from({ length: 3 }, () => ({ a: rand(0, TAU), d: rand(0.1, 0.55), s: rand(0.1, 0.22) })),
    };
  }

  function burst(x, y, n, color, speed = 160) {
    const count = reduced ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count && g.parts.length < 320; i++) {
      const a = rand(0, TAU), s = rand(speed * 0.3, speed);
      g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rand(0.35, 0.9), size: rand(1.2, 3.2), color });
    }
  }

  function startWave() {
    g.wave++;
    const src = pool();
    const count = 4 + g.wave * 2;
    const offset = Math.floor(Math.random() * src.length);
    g.queue = Array.from({ length: count }, (_, i) => src[(offset + i) % src.length]);
    g.queue.sort(() => Math.random() - 0.5);
    g.banner = 1.7;
    g.spawnT = 1.0;
    hud();
  }

  function fire() {
    const s = g.ship, n = g.wave >= 6 ? 3 : g.wave >= 3 ? 2 : 1;
    const shots = n === 1 ? [[0, 0]] : n === 2 ? [[-9, 0], [9, 0]] : [[0, 0], [-12, -70], [12, 70]];
    for (const [ox, vx] of shots) g.bullets.push({ x: s.x + ox, y: s.y - 20, vx, vy: -640 });
  }

  function addLog(k) {
    const li = document.createElement("li");
    const name = document.createElement("b"); name.textContent = k.name;
    const meta = document.createElement("span");
    meta.textContent = ` · ${fmt(k.src.diaMax || 0)} m · ${fmt(k.src.speedKmh || 0)} km/h`;
    li.append(name, meta);
    if (k.haz) { const b = document.createElement("em"); b.textContent = "hazardous"; li.append(" ", b); }
    ui.log.prepend(li);
    while (ui.log.children.length > 5) ui.log.lastChild.remove();
  }

  function destroy(k) {
    const pts = (10 + Math.round(k.r)) * (k.haz ? 2 : 1);
    g.score += k.fragment ? Math.round(pts / 2) : pts;
    burst(k.x, k.y, 14 + Math.round(k.r / 2), k.haz ? "255,120,140" : "255,200,140");
    if (!k.fragment) {
      g.captured++; g.metres += k.src.diaMax || 0; if (k.haz) g.haz++;
      addLog(k);
    }
    if (k.r > 30 && !k.fragment) { // big rocks break in two
      for (const dir of [-1, 1]) g.rocks.push(makeRock(k.src, { fragment: true, r: k.r * 0.5, x: k.x + dir * k.r * 0.4, y: k.y, vx: dir * rand(45, 85) }));
    }
    g.rocks.splice(g.rocks.indexOf(k), 1);
    hud();
  }

  function hurt(x, y) {
    g.shields--;
    g.shake = reduced ? 0 : 0.35;
    burst(x, y, 26, "120,190,255", 220);
    hud();
    if (g.shields <= 0) gameOver();
  }

  /* ---------- update ---------- */
  function update(dt) {
    g.t += dt;
    const s = g.ship;
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (kx) s.tx = clamp(s.tx + kx * 580 * dt, 24, W - 24);
    s.x += (s.tx - s.x) * Math.min(1, dt * 14);
    s.inv = Math.max(0, s.inv - dt);
    g.shake = Math.max(0, g.shake - dt);

    s.cool -= dt;
    if (s.cool <= 0) { fire(); s.cool = 0.17; }

    if (g.banner > 0) g.banner -= dt;
    else if (g.queue.length) {
      g.spawnT -= dt;
      if (g.spawnT <= 0) { g.rocks.push(makeRock(g.queue.pop())); g.spawnT = clamp(1.3 - g.wave * 0.07, 0.45, 1.3); }
    } else if (!g.rocks.length) startWave();

    for (const b of g.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    g.bullets = g.bullets.filter((b) => b.y > -20 && b.x > -20 && b.x < W + 20);

    for (const k of [...g.rocks]) {
      k.x += k.vx * dt; k.y += k.vy * dt; k.rot += k.spin * dt; k.flash = Math.max(0, k.flash - dt);
      if (k.x < k.r && k.vx < 0) k.vx = -k.vx;
      if (k.x > W - k.r && k.vx > 0) k.vx = -k.vx;
      // bullets
      for (let i = g.bullets.length - 1; i >= 0; i--) {
        const b = g.bullets[i];
        if ((b.x - k.x) ** 2 + (b.y - k.y) ** 2 < (k.r + 3) ** 2) {
          g.bullets.splice(i, 1); k.hp--; k.flash = 0.12;
          burst(b.x, b.y, 3, "200,230,255", 90);
          if (k.hp <= 0) { destroy(k); break; }
        }
      }
      if (!g.rocks.includes(k)) continue;
      // ship collision
      if (s.inv <= 0 && (s.x - k.x) ** 2 + (s.y - k.y) ** 2 < (k.r + 13) ** 2) {
        s.inv = 1.6; const x = k.x, y = k.y;
        g.rocks.splice(g.rocks.indexOf(k), 1); burst(x, y, 20, "255,200,140");
        hurt(s.x, s.y); if (state !== "playing") return; continue;
      }
      // reached Earth's atmosphere
      if (k.y - k.r > H - 22) {
        g.rocks.splice(g.rocks.indexOf(k), 1);
        hurt(k.x, H - 22); if (state !== "playing") return;
      }
    }

    for (const p of g.parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; }
    g.parts = g.parts.filter((p) => p.life < p.max);
  }

  /* ---------- draw ---------- */
  function drawRock(k) {
    ctx.save();
    ctx.translate(k.x, k.y);
    if (k.haz) ctx.drawImage(SPR.haz, -k.r * 2, -k.r * 2, k.r * 4, k.r * 4);
    ctx.rotate(k.rot);
    ctx.beginPath();
    k.verts.forEach((v, i) => {
      const x = Math.cos(v.a) * k.r * v.k, y = Math.sin(v.a) * k.r * v.k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    const gr = ctx.createRadialGradient(-k.r * 0.35, -k.r * 0.4, k.r * 0.1, 0, 0, k.r * 1.1);
    gr.addColorStop(0, k.haz ? "#b08a86" : "#a89f92"); gr.addColorStop(1, k.haz ? "#40232a" : "#38332d");
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = k.haz ? "rgba(255,92,122,.9)" : "rgba(210,200,185,.35)"; ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,.22)";
    for (const c of k.craters) { ctx.beginPath(); ctx.arc(Math.cos(c.a) * k.r * c.d, Math.sin(c.a) * k.r * c.d, k.r * c.s, 0, TAU); ctx.fill(); }
    if (k.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, k.flash * 6)})`; ctx.beginPath(); k.verts.forEach((v, i) => { const x = Math.cos(v.a) * k.r * v.k, y = Math.sin(v.a) * k.r * v.k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (k.r > 28 && !k.fragment) {
      ctx.font = '11px "Inter", system-ui, sans-serif'; ctx.textAlign = "center"; ctx.fillStyle = "rgba(220,228,255,.6)";
      ctx.fillText(k.name, k.x, k.y + k.r + 15);
    }
  }

  function drawShip(s, t) {
    if (s.inv > 0 && Math.floor(t * 18) % 2) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.drawImage(SPR.ship, -34, -30, 68, 68);
    const fl = 10 + Math.sin(t * 60) * 4 + 4;
    const fg = ctx.createLinearGradient(0, 8, 0, 8 + fl * 1.6);
    fg.addColorStop(0, "rgba(255,230,180,.95)"); fg.addColorStop(1, "rgba(255,110,50,0)");
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(0, 8 + fl * 1.6); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -22); ctx.lineTo(16, 12); ctx.lineTo(6, 7); ctx.lineTo(0, 11); ctx.lineTo(-6, 7); ctx.lineTo(-16, 12); ctx.closePath();
    const bg = ctx.createLinearGradient(0, -22, 0, 12); bg.addColorStop(0, "#ffffff"); bg.addColorStop(1, "#ff9b6a");
    ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.stroke();
    ctx.fillStyle = "#6aa8ff"; ctx.beginPath(); ctx.ellipse(0, -5, 2.6, 6, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function draw(t, dt) {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (g && g.shake > 0) ctx.translate(rand(-4, 4) * g.shake * 3, rand(-4, 4) * g.shake * 3);

    // stars
    ctx.fillStyle = "#fff";
    for (const st of stars) {
      st.y += dt * 0.03 * st.z * (state === "playing" ? 3.2 : 1);
      if (st.y > 1) { st.y = 0; st.x = Math.random(); }
      ctx.globalAlpha = 0.25 + st.z * 0.6;
      ctx.fillRect(st.x * W, st.y * H, st.z * 1.8, st.z * 1.8);
    }
    ctx.globalAlpha = 1;

    // Earth's horizon
    const R = W * 1.5, cy = H + R - 22;
    const eg = ctx.createRadialGradient(W / 2, cy - R * 0.2, R * 0.3, W / 2, cy, R * 1.02);
    eg.addColorStop(0, "#0d2a5c"); eg.addColorStop(0.85, "#16408a"); eg.addColorStop(1, "#4a8fe0");
    ctx.beginPath(); ctx.arc(W / 2, cy, R, 0, TAU); ctx.fillStyle = eg; ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = "rgba(120,180,255,.13)"; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(170,210,255,.7)"; ctx.stroke();

    if (g) {
      g.rocks.forEach(drawRock);
      for (const b of g.bullets) {
        ctx.drawImage(SPR.bolt, b.x - 11, b.y - 11, 22, 22);
        ctx.strokeStyle = "#e8f6ff"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); ctx.stroke();
      }
      drawShip(g.ship, g.t);
      for (const p of g.parts) {
        ctx.globalAlpha = 1 - p.life / p.max; ctx.fillStyle = `rgb(${p.color})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - p.life / p.max * 0.5), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (g.banner > 0 && state === "playing") {
        ctx.globalAlpha = clamp(g.banner * 1.5, 0, 1);
        ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = '700 38px "Space Grotesk", system-ui, sans-serif';
        ctx.fillText(`Wave ${g.wave}`, W / 2, H * 0.36);
        ctx.font = '500 15px "Inter", system-ui, sans-serif'; ctx.fillStyle = "rgba(220,228,255,.8)";
        ctx.fillText(g.wave >= 6 ? "Triple shot online" : g.wave >= 3 ? "Double shot online" : "Hold the line", W / 2, H * 0.36 + 28);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  /* ---------- HUD & overlay ---------- */
  function hud() {
    ui.score.textContent = fmt(g ? g.score : 0);
    ui.best.textContent = fmt(best);
    ui.wave.textContent = g ? String(Math.max(1, g.wave)) : "1";
    const sh = g ? g.shields : 3;
    ui.shields.replaceChildren(...Array.from({ length: 3 }, (_, i) => {
      const p = document.createElement("span"); p.className = "pip" + (i < sh ? " on" : ""); return p;
    }));
    ui.shields.setAttribute("aria-label", `${sh} of 3 shields`);
  }
  function showOverlay(title, text, btn) {
    ui.title.textContent = title; ui.text.textContent = text; ui.btn.textContent = btn;
    ui.overlay.hidden = false; ui.wrap.classList.remove("playing");
    ui.btn.focus({ preventScroll: true });
  }

  /* ---------- flow ---------- */
  function start() {
    state = "idle"; relayout();
    g = newGame(); state = "playing";
    ui.log.replaceChildren();
    ui.overlay.hidden = true; ui.wrap.classList.add("playing");
    last = performance.now(); hud();
    cvs.focus({ preventScroll: true });
  }
  function pause() {
    if (state !== "playing") return;
    state = "paused"; keys.left = keys.right = false;
    showOverlay("Paused", "Take a breath. Your ship and the asteroids are frozen.", "Resume");
  }
  function resume() {
    state = "playing"; ui.overlay.hidden = true; ui.wrap.classList.add("playing"); last = performance.now(); cvs.focus({ preventScroll: true });
  }
  function gameOver() {
    state = "over"; keys.left = keys.right = false;
    g.newBest = g.score > best;
    if (g.newBest) { best = g.score; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ } }
    hud();
    const real = window.CosmicData?.asteroids?.[0];
    showOverlay(
      "Earth's shields are down",
      `${g.newBest ? `New best score: ${fmt(g.score)}!` : `Score: ${fmt(g.score)}.`} You stopped ${g.captured} asteroid${g.captured === 1 ? "" : "s"}` +
        `${g.haz ? ` (${g.haz} potentially hazardous)` : ""} with a combined size of ${fmt(g.metres)} m, and reached wave ${g.wave}.`,
      "Play again",
    );
    if (real) ui.note.textContent = `In real life, this week's closest flyby is ${real.name}, passing at ${fmt(real.missLd, 1)} lunar distances.`;
  }

  ui.btn.addEventListener("click", () => { if (state === "paused") resume(); else start(); });

  /* ---------- input ---------- */
  function pointerX(e) {
    const r = cvs.getBoundingClientRect();
    return clamp(((e.clientX - r.left) / r.width) * W, 24, W - 24);
  }
  cvs.addEventListener("pointermove", (e) => { if (state === "playing") g.ship.tx = pointerX(e); });
  cvs.addEventListener("pointerdown", (e) => { if (state === "playing") g.ship.tx = pointerX(e); });

  const KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
  window.addEventListener("keydown", (e) => {
    if (e.target instanceof Element && e.target.closest("input, textarea, select, dialog")) return;
    if (state === "playing") {
      if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = true; e.preventDefault(); }
      else if (e.key === "p" || e.key === "P" || e.key === "Escape") { pause(); }
      else if (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown") e.preventDefault();
    } else if (state === "paused" && (e.key === "p" || e.key === "P" || e.key === "Escape")) resume();
  });
  window.addEventListener("keyup", (e) => { if (KEYMAP[e.key]) keys[KEYMAP[e.key]] = false; });
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  /* ---------- loop ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (state === "playing") update(dt);
    draw(now / 1000, dt);
  }
  function loopOn() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function loopOff() { cancelAnimationFrame(raf); raf = 0; }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) loopOn(); else { if (state === "playing") pause(); loopOff(); }
    }, { threshold: 0.15 }).observe(cvs);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) loopOff(); else loopOn(); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (state !== "playing") layout(); fit(); }).observe(ui.wrap);
  else window.addEventListener("resize", relayout);

  relayout();
  hud();
  updateNote();
  loopOn();
})();
