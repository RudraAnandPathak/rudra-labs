/* Cosmic Window — live NASA data, no build step, no dependencies.
 *
 * APIs used (all public, all callable from the browser):
 *  - APOD (new, Sept 2026+): https://science.nasa.gov/wp-json/wp/v2/apod-basic  — no key
 *      latest:  ?per_page=1  (returns a list)
 *      by date: /YYMMDD      (returns one object, 404 if no entry)
 *    The old api.nasa.gov/planetary/apod is being archived on 2026-12-01 — do not use it.
 *  - NeoWs asteroid feed:  https://api.nasa.gov/neo/rest/v1/feed          — needs key (DEMO_KEY works)
 *  - EPIC Earth imagery:   https://api.nasa.gov/EPIC/api/natural          — needs key
 *                          fallback https://epic.gsfc.nasa.gov/api/natural — no key
 *  - Image & Video Library: https://images-api.nasa.gov/search            — no key
 *
 * Security note: text from APIs is never inserted with innerHTML. HTML fields
 * (APOD explanation/credit) are parsed off-DOM and only their text is used.
 */

"use strict";

const APOD_BASE = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";
const NASA_API = "https://api.nasa.gov";
const EPIC_FALLBACK = "https://epic.gsfc.nasa.gov/api/natural";
const EPIC_ARCHIVE = "https://epic.gsfc.nasa.gov/archive/natural";
const IMAGES_API = "https://images-api.nasa.gov/search";
const KEY_STORAGE = "cosmic-window:nasa-api-key";
const TAU = Math.PI * 2;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- small helpers ---------- */

const $ = (sel) => document.querySelector(sel);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

function setState(container, kind, message) {
  container.replaceChildren(el("div", { class: kind, role: kind === "error" ? "alert" : null, text: message }));
}

/** Show a feed's health in the hero status chips. */
function setStatus(src, state, detail) {
  const li = document.querySelector(`.status [data-src="${src}"]`);
  if (!li) return;
  li.dataset.state = state;
  const label = li.dataset.label || "";
  li.querySelector("span").textContent = detail ? `${label} · ${detail}` : label;
}

function parseHtml(html) {
  const doc = new DOMParser().parseFromString(String(html), "text/html");
  doc.querySelectorAll("script, style, noscript, template").forEach((n) => n.remove());
  return doc;
}

/** Convert an HTML string from an API into plain text, safely (no scripts run, nothing attached to the page). */
function htmlToText(html) {
  if (!html) return "";
  return (parseHtml(html).body.textContent || "").replace(/\s+/g, " ").trim();
}

/** Split HTML into paragraph texts. NASA's APOD text uses <br><br> rather than <p>. */
function htmlToParagraphs(html) {
  if (!html) return [];
  const doc = parseHtml(html);
  const ps = [...doc.body.querySelectorAll("p")].map((p) => p.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (ps.length) return ps;
  doc.body.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  return doc.body.textContent.split(/\n+/).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** Only allow http(s) URLs from API data into src/href. */
function safeUrl(u) {
  try {
    const url = new URL(u, location.href);
    if (url.protocol === "http:" && /(^|\.)nasa\.gov$/.test(url.hostname)) url.protocol = "https:"; // avoid mixed-content blocks
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** NASA's image service takes w/h in the query string; ask for a web-sized version instead of a 3,700px original. */
function scaledImage(u, maxW = 1600) {
  try {
    const url = new URL(u);
    const w = Number(url.searchParams.get("w")), h = Number(url.searchParams.get("h"));
    if (w > maxW && h > 0) {
      url.searchParams.set("w", String(maxW));
      url.searchParams.set("h", String(Math.round((h * maxW) / w)));
      return url.href;
    }
  } catch { /* use the original */ }
  return u;
}

const pad = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtNum = (n, digits = 0) => Number(n).toLocaleString(undefined, { maximumFractionDigits: digits });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reveal = (nodes) => window.CosmicFX?.reveal(nodes);

function getKey() {
  try {
    return localStorage.getItem(KEY_STORAGE) || "DEMO_KEY";
  } catch {
    return "DEMO_KEY";
  }
}
function setKey(k) {
  try {
    if (k) localStorage.setItem(KEY_STORAGE, k);
    else localStorage.removeItem(KEY_STORAGE);
  } catch { /* storage unavailable — key lasts for this page view only */ }
  sessionKey = k || "DEMO_KEY";
}
let sessionKey = getKey();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function getJSON(url, { timeoutMs = 15000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) {
      let msg = `Request failed (HTTP ${res.status}).`;
      if (res.status === 429) msg = "NASA's rate limit was reached. Add your own free API key (top right) or try again in an hour.";
      if (res.status === 403) msg = "NASA rejected the API key. Check it under “API key” (top right).";
      throw new HttpError(res.status, msg);
    }
    return await res.json();
  } catch (err) {
    if (err.name === "AbortError") throw new Error("NASA took too long to respond. Try again shortly.");
    if (err instanceof HttpError) throw err;
    throw new Error("Couldn't reach NASA (network or browser blocked the request).");
  } finally {
    clearTimeout(timer);
  }
}

/** A soft glowing dot, pre-rendered once and reused (much cheaper than a gradient per dot per frame). */
function glowSprite(r, g, b, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const h = size / 2;
  const gr = x.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.25, `rgba(${r},${g},${b},.55)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return c;
}

/* ---------- APOD ---------- */

const apodOut = $("#apodOut");
const apodDate = $("#apodDate");
apodDate.max = isoLocal(new Date());

/** YYYY-MM-DD -> YYMMDD, the new APOD date route. */
const toApodSlug = (iso) => iso.replace(/-/g, "").slice(2);

function youtubeEmbed(u) {
  try {
    const url = new URL(u);
    if (url.hostname.includes("youtube.com")) {
      if (url.pathname.startsWith("/embed/")) return url.href;
      const id = url.searchParams.get("v");
      if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
    }
    if (url.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(url.pathname.slice(1))}`;
    if (url.hostname.includes("vimeo.com")) {
      if (url.hostname.startsWith("player.")) return url.href;
      const id = url.pathname.split("/").filter(Boolean).pop();
      if (/^\d+$/.test(id || "")) return `https://player.vimeo.com/video/${id}`;
    }
  } catch { /* fall through */ }
  return null;
}

function renderApod(item) {
  const title = htmlToText(item.title?.rendered ?? item.title) || "Untitled";
  const media = safeUrl(item.hdurl) || null;
  const page = safeUrl(item.permalink) || safeUrl(item.url) || "https://science.nasa.gov/apod/";
  const isVideo = String(item.media_type || "").toLowerCase() === "video";
  const altText = htmlToText(item.alt) || title;

  let mediaNode;
  let tilt = false;
  if (!media) {
    mediaNode = el("div", { class: "empty" }, "No media for this entry. ", el("a", { href: page, target: "_blank", rel: "noopener" }, "View on NASA →"));
  } else if (isVideo) {
    const embed = youtubeEmbed(media);
    if (embed) {
      mediaNode = el("iframe", { src: embed, title, allow: "fullscreen; picture-in-picture", loading: "lazy", referrerpolicy: "strict-origin-when-cross-origin" });
    } else if (/\.(mp4|webm|mov)(\?|$)/i.test(media)) {
      mediaNode = el("video", { src: media, controls: true, playsinline: true, preload: "metadata" });
    } else {
      mediaNode = el("div", { class: "empty" }, "Today's entry is interactive media. ", el("a", { href: page, target: "_blank", rel: "noopener" }, "Open it on NASA →"));
    }
  } else {
    const img = el("img", { src: scaledImage(media), alt: altText, loading: "lazy" });
    img.addEventListener("error", () => { if (img.dataset.fallback !== "1") { img.dataset.fallback = "1"; img.src = media; } });
    mediaNode = el("a", { href: media, target: "_blank", rel: "noopener", title: "Open full resolution" }, img);
    tilt = true;
  }

  const paras = htmlToParagraphs(item.explanation).map((t) => t.replace(/^Explanation:\s*/i, ""));
  const credit = htmlToText(item.credit) || htmlToText(item.copyright);

  const media_ = el("div", { class: tilt ? "apod-media tilt" : "apod-media", "data-tilt": tilt ? "5" : null }, mediaNode);
  apodOut.replaceChildren(
    media_,
    el("div", { class: "apod-text" },
      el("h3", { text: title }),
      el("div", { class: "meta", text: item.date ? String(item.date).slice(0, 10) : "" }),
      paras.map((t) => el("p", { class: /^Tomorrow's picture/i.test(t) ? "teaser" : null, text: t })),
      credit ? el("p", { class: "credit", text: credit.startsWith("Image Credit") ? credit : `Credit: ${credit}` }) : null,
      el("p", {}, el("a", { href: page, target: "_blank", rel: "noopener" }, "Read on science.nasa.gov →")),
    ),
  );

  const d = String(item.date || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) apodDate.value = d;
  setStatus("apod", "ok", d);
}

async function loadApod(isoDate) {
  setState(apodOut, "loading", "Fetching from NASA…");
  try {
    const data = isoDate
      ? await getJSON(`${APOD_BASE}/${toApodSlug(isoDate)}`)
      : await getJSON(`${APOD_BASE}?per_page=1`);
    const item = Array.isArray(data) ? data[0] : data;
    if (!item) throw new Error("No picture found.");
    renderApod(item);
  } catch (err) {
    const msg = err.status === 404
      ? `No Astronomy Picture of the Day found for ${isoDate}.` +
        (isoDate === isoLocal(new Date()) ? " APOD is published on US Eastern time, so today's may not be up yet." : " Try another date.")
      : err.message;
    setState(apodOut, "error", msg);
    if (err.status !== 404) setStatus("apod", "fail");
    throw err;
  }
}

async function loadRandomApod() {
  const start = new Date(2000, 0, 1).getTime();
  for (let attempt = 0; attempt < 4; attempt++) {
    const d = new Date(start + Math.random() * (Date.now() - start - 86400000));
    try {
      await loadApod(isoLocal(d));
      return;
    } catch (err) {
      if (err.status !== 404) return; // real failure — already shown
    }
  }
}

$("#apodForm").addEventListener("submit", (e) => {
  e.preventDefault();
  loadApod(apodDate.value || null).catch(() => {});
});
$("#apodRandom").addEventListener("click", () => loadRandomApod());

/* ---------- Asteroid radar (canvas) ---------- */

/**
 * A tilted "radar disc" with Earth in the middle. Distance from Earth is drawn on
 * a log scale (so a 1 LD flyby and a 200 LD flyby both fit), the angle is arbitrary
 * but stable per asteroid (we don't have real orbital positions in this feed).
 * Dots are depth-sorted by their position on the disc so the near side appears closer.
 */
const Radar = (() => {
  const cvs = $("#neoViz");
  if (!cvs) return { set() {}, highlight() {}, filter() {} };
  const ctx = cvs.getContext("2d");
  const tip = $("#radarTip");
  const wrap = cvs.parentElement;
  const SPR = { safe: glowSprite(120, 200, 255), haz: glowSprite(255, 92, 122), earth: glowSprite(90, 160, 255), moon: glowSprite(220, 225, 240) };
  const YS = 0.5; // vertical squash of the disc = tilt
  let W = 0, H = 0, items = [], ringMax = 100, onlyHaz = false, hi = null, hover = null, visible = false, raf = 0, pos = [];

  const hashAngle = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 36000) / 36000 * TAU; };
  const radiusFor = (ld) => {
    const rE = W * 0.03, R = W * 0.455;
    return rE + (R - rE) * (Math.log10(1 + ld) / Math.log10(1 + ringMax));
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cvs.getBoundingClientRect();
    W = Math.max(280, Math.round(r.width)); H = Math.round(r.height) || Math.round(W * 0.625);
    cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(performance.now());
  }

  function draw(t) {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const T = REDUCED_MOTION ? 0 : t;

    // distance rings
    const rings = [1, 10, 100, 1000].filter((v) => v < ringMax).concat(ringMax);
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    for (const v of rings) {
      const r = radiusFor(v);
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * YS, 0, 0, TAU);
      if (v === 1) { ctx.setLineDash([4, 5]); ctx.strokeStyle = "rgba(225,232,255,.42)"; }
      else { ctx.setLineDash([]); ctx.strokeStyle = "rgba(150,180,255,.15)"; }
      ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = v === 1 ? "rgba(225,232,255,.75)" : "rgba(160,175,215,.6)";
      ctx.fillText(v === 1 ? "Moon · 1 LD" : `${fmtNum(v)} LD`, cx + r * 0.72 + 6, cy + r * YS * 0.7 + 2);
    }
    // spokes
    ctx.strokeStyle = "rgba(150,180,255,.07)";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const R = radiusFor(ringMax);
      ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * R, cy - Math.sin(a) * R * YS); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R * YS); ctx.stroke();
    }
    // sweeping beam
    const sweep = (T * 0.00035) % TAU;
    if (!REDUCED_MOTION && ctx.createConicGradient) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, YS);
      const g = ctx.createConicGradient(sweep, 0, 0);
      g.addColorStop(0, "rgba(106,168,255,.0)"); g.addColorStop(0.86, "rgba(106,168,255,0)"); g.addColorStop(1, "rgba(106,168,255,.22)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, radiusFor(ringMax), 0, TAU); ctx.fill();
      ctx.restore();
    }

    // Earth
    const eg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, W * 0.03);
    eg.addColorStop(0, "#9fd0ff"); eg.addColorStop(0.6, "#2f6fd0"); eg.addColorStop(1, "#10285a");
    ctx.drawImage(SPR.earth, cx - W * 0.07, cy - W * 0.07, W * 0.14, W * 0.14);
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cx, cy, W * 0.022, 0, TAU); ctx.fill();

    // the Moon, for scale
    const ma = T * 0.0006 + 1.2, mr = radiusFor(1);
    const mx = cx + Math.cos(ma) * mr, my = cy + Math.sin(ma) * mr * YS;
    ctx.drawImage(SPR.moon, mx - 8, my - 8, 16, 16);
    ctx.fillStyle = "#e6e9f5"; ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, TAU); ctx.fill();

    // asteroids, back to front
    pos = [];
    const list = items.map((it) => {
      const r = radiusFor(it.missLd);
      const a = it.base + T * 0.00006 * (1.6 - (r / radiusFor(ringMax)));
      return { it, r, a, depth: Math.sin(a) };
    }).sort((p, q) => p.depth - q.depth);
    for (const { it, r, a, depth } of list) {
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * YS;
      let alpha = onlyHaz && !it.hazardous ? 0.14 : 0.55 + 0.45 * (depth * 0.5 + 0.5);
      let size = it.size * (0.85 + 0.3 * (depth * 0.5 + 0.5));
      // flash as the radar beam passes over it
      if (!REDUCED_MOTION) {
        const d = ((sweep - a) % TAU + TAU) % TAU; // how far the beam is past this dot
        if (d < 0.5) { alpha = Math.min(1, alpha + (0.5 - d)); size *= 1 + (0.5 - d) * 0.5; }
      }
      const spr = it.hazardous ? SPR.haz : SPR.safe;
      ctx.globalAlpha = alpha;
      ctx.drawImage(spr, x - size * 2.4, y - size * 2.4, size * 4.8, size * 4.8);
      ctx.fillStyle = it.hazardous ? "#ffd0d9" : "#e3f4ff";
      ctx.beginPath(); ctx.arc(x, y, size * 0.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      pos.push({ it, x, y, rad: Math.max(10, size * 2) });
      if (it.name === hi || it.name === hover) {
        ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, size * 1.7 + 3, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.textBaseline = "alphabetic";
        ctx.fillText(it.name, Math.min(x + 12, W - 90), y - 10);
        ctx.textBaseline = "middle";
      }
    }
  }

  function loop(t) {
    if (!visible || REDUCED_MOTION || document.hidden) { raf = 0; return; }
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (!raf && !REDUCED_MOTION) raf = requestAnimationFrame(loop); };

  function set(rows) {
    const maxLd = Math.max(2, ...rows.map((r) => r.missLd));
    ringMax = [30, 100, 300, 1000, 3000].find((v) => v >= maxLd) || Math.ceil(maxLd);
    items = rows.map((r) => ({ ...r, base: hashAngle(r.name), size: clamp(2.2 + Math.sqrt(r.diaMax || 0) * 0.2, 2.6, 8) }));
    const closest = rows[0];
    cvs.setAttribute("aria-label", rows.length
      ? `Radar view of ${rows.length} asteroids passing Earth this week. Closest: ${closest.name} at ${fmtNum(closest.missLd, 1)} lunar distances.`
      : "Radar view of asteroids passing Earth: none found.");
    draw(performance.now());
  }

  cvs.addEventListener("pointermove", (e) => {
    const r = cvs.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = Infinity;
    for (const p of pos) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.rad && d < bd) { best = p; bd = d; }
    }
    hover = best ? best.it.name : null;
    if (best) {
      const it = best.it;
      tip.textContent = `${it.name} · ${fmtNum(it.missLd, 1)} LD (${fmtNum(it.missKm)} km) · ${fmtNum(it.diaMin)}–${fmtNum(it.diaMax)} m${it.hazardous ? " · hazardous" : ""}`;
      tip.hidden = false;
      const tw = tip.offsetWidth;
      tip.style.transform = `translate(${Math.max(6, Math.min(x + 14, r.width - tw - 6))}px, ${Math.max(6, y - 38)}px)`;
    } else tip.hidden = true;
    if (REDUCED_MOTION) draw(0);
  });
  cvs.addEventListener("pointerleave", () => { hover = null; tip.hidden = true; if (REDUCED_MOTION) draw(0); });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(wrap);
  else window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(cvs);
  } else { visible = true; start(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  resize();

  return {
    set,
    highlight(name) { hi = name; if (REDUCED_MOTION) draw(0); },
    filter(v) { onlyHaz = v; if (REDUCED_MOTION) draw(0); },
  };
})();

/* ---------- Asteroids (NeoWs) ---------- */

const neoOut = $("#neoOut");
const neoStats = $("#neoStats");
const hazOnly = $("#hazOnly");
let neoRows = [];

function flattenNeo(data) {
  const rows = [];
  for (const list of Object.values(data.near_earth_objects || {})) {
    for (const o of list) {
      const ca = (o.close_approach_data || [])[0];
      if (!ca) continue;
      const d = o.estimated_diameter?.meters || {};
      rows.push({
        name: o.name.replace(/[()]/g, "").trim(),
        url: safeUrl(o.nasa_jpl_url),
        hazardous: !!o.is_potentially_hazardous_asteroid,
        diaMin: d.estimated_diameter_min,
        diaMax: d.estimated_diameter_max,
        when: ca.close_approach_date_full || ca.close_approach_date,
        missKm: Number(ca.miss_distance?.kilometers),
        missLd: Number(ca.miss_distance?.lunar),
        speedKmh: Number(ca.relative_velocity?.kilometers_per_hour),
      });
    }
  }
  return rows.sort((a, b) => a.missKm - b.missKm);
}

function renderNeo() {
  const rows = hazOnly.checked ? neoRows.filter((r) => r.hazardous) : neoRows;
  const haz = neoRows.filter((r) => r.hazardous).length;
  const closest = neoRows[0];
  const biggest = neoRows.reduce((m, r) => (r.diaMax > (m?.diaMax ?? 0) ? r : m), null);
  const fastest = neoRows.reduce((m, r) => (r.speedKmh > (m?.speedKmh ?? 0) ? r : m), null);
  const stat = (big, small) => el("div", { class: "stat tilt", "data-tilt": "12" }, el("b", { text: big }), el("span", { text: small }));

  neoStats.replaceChildren(
    stat(fmtNum(neoRows.length), "close approaches this week"),
    stat(fmtNum(haz), "flagged potentially hazardous"),
    closest ? stat(`${fmtNum(closest.missLd, 1)} LD`, `closest: ${closest.name}`) : null,
    biggest ? stat(`~${fmtNum(biggest.diaMax)} m`, `largest: ${biggest.name}`) : null,
    fastest ? stat(`${fmtNum(fastest.speedKmh)} km/h`, `fastest: ${fastest.name}`) : null,
  );

  if (!rows.length) {
    setState(neoOut, "empty", hazOnly.checked ? "No potentially hazardous asteroids pass Earth this week." : "No close approaches found.");
    return;
  }

  const maxLd = Math.max(...rows.map((r) => r.missLd));
  const body = rows.map((r) => {
    const tr = el("tr", {},
      el("td", {}, r.url ? el("a", { href: r.url, target: "_blank", rel: "noopener", text: r.name }) : r.name),
      el("td", { text: r.when }),
      el("td", { class: "num", text: `${fmtNum(r.diaMin)}–${fmtNum(r.diaMax)} m` }),
      el("td", { class: "num", text: fmtNum(r.missLd, 2) }),
      el("td", { style: "min-width:90px" }, el("div", { class: "bar", style: `width:${Math.max(3, (r.missLd / maxLd) * 100)}%`, title: `${fmtNum(r.missKm)} km` })),
      el("td", { class: "num", text: fmtNum(r.speedKmh) }),
      el("td", {}, el("span", { class: r.hazardous ? "badge haz" : "badge", text: r.hazardous ? "Hazardous" : "Safe pass" })),
    );
    tr.addEventListener("mouseenter", () => Radar.highlight(r.name));
    tr.addEventListener("mouseleave", () => Radar.highlight(null));
    return tr;
  });

  neoOut.replaceChildren(
    el("div", { class: "table-wrap" },
      el("table", {},
        el("thead", {}, el("tr", {},
          el("th", { text: "Name" }), el("th", { text: "Closest approach (UTC)" }),
          el("th", { class: "num", text: "Size" }), el("th", { class: "num", text: "Miss (LD)" }),
          el("th", { text: "" }), el("th", { class: "num", text: "Speed km/h" }), el("th", { text: "Status" }),
        )),
        el("tbody", {}, body),
      ),
    ),
  );
}

async function loadNeo() {
  setState(neoOut, "loading", "Tracking asteroids…");
  neoStats.replaceChildren();
  setStatus("neo", "loading");
  const start = new Date();
  const end = new Date(start.getTime() + 6 * 86400000); // feed allows up to 7 days
  const url = `${NASA_API}/neo/rest/v1/feed?start_date=${isoLocal(start)}&end_date=${isoLocal(end)}&api_key=${encodeURIComponent(sessionKey)}`;
  try {
    neoRows = flattenNeo(await getJSON(url, { timeoutMs: 25000 }));
    window.CosmicData = { asteroids: neoRows }; // used by the Asteroid Defender game
    document.dispatchEvent(new CustomEvent("cosmic:asteroids"));
    Radar.set(neoRows);
    renderNeo();
    setStatus("neo", "ok", `${neoRows.length} this week`);
  } catch (err) {
    setState(neoOut, "error", err.message);
    setStatus("neo", "fail");
  }
}
hazOnly.addEventListener("change", () => {
  Radar.filter(hazOnly.checked);
  if (neoRows.length) renderNeo();
});

/* ---------- EPIC (Earth) ---------- */

const epicOut = $("#epicOut");
let epicTimer = null;

function epicImageUrl(item, kind = "jpg") {
  // item.date looks like "2026-11-20 00:31:45" (UTC)
  const [y, m, d] = item.date.slice(0, 10).split("-");
  return `${EPIC_ARCHIVE}/${y}/${m}/${d}/${kind}/${encodeURIComponent(item.image)}.jpg`;
}

function renderEpic(items) {
  clearInterval(epicTimer);
  epicTimer = null;
  let current = 0;
  const mainImg = el("img", { alt: "", src: "" });
  const caption = el("div", { class: "apod-text" });
  const strip = el("div", { class: "epic-strip", role: "group", "aria-label": "Choose image time" });
  let preloaded = false;

  const playBtn = el("button", { type: "button", class: "ghost", "aria-pressed": "false" }, "Play rotation");
  function stop() {
    clearInterval(epicTimer); epicTimer = null;
    playBtn.textContent = "Play rotation"; playBtn.setAttribute("aria-pressed", "false");
  }
  playBtn.addEventListener("click", () => {
    if (epicTimer) return stop();
    if (!preloaded) { preloaded = true; items.forEach((it) => { new Image().src = epicImageUrl(it, "jpg"); }); }
    playBtn.textContent = "Pause"; playBtn.setAttribute("aria-pressed", "true");
    epicTimer = setInterval(() => show((current + 1) % items.length), 500);
  });

  function show(i) {
    current = i;
    const it = items[i];
    mainImg.src = epicImageUrl(it, "jpg");
    mainImg.alt = `Earth from DSCOVR EPIC, ${it.date} UTC`;
    const c = it.centroid_coordinates || {};
    caption.replaceChildren(
      el("h3", { text: "Our planet, today" }),
      el("div", { class: "meta", text: `${it.date} UTC · image ${i + 1} of ${items.length}` }),
      el("p", { text: it.caption || "Natural-color image of the sunlit side of Earth." }),
      c.lat != null ? el("p", { class: "credit", text: `Centered over latitude ${fmtNum(c.lat, 1)}°, longitude ${fmtNum(c.lon, 1)}°` }) : null,
      el("p", { class: "credit", text: "Pick a time, or play it to watch Earth turn:" }),
      strip,
      REDUCED_MOTION ? null : playBtn,
    );
    [...strip.children].forEach((b, j) => b.setAttribute("aria-pressed", String(j === current)));
  }

  items.forEach((it, i) => {
    strip.append(el("button", { type: "button", "aria-label": `${it.date} UTC`, title: it.date.slice(11, 16) + " UTC", onclick: () => { stop(); show(i); } },
      el("img", { src: epicImageUrl(it, "thumbs"), alt: "", loading: "lazy" })));
  });

  epicOut.replaceChildren(
    el("div", { class: "epic-main tilt", "data-tilt": "6" }, el("div", { class: "hud" }), el("div", { class: "hud two" }), mainImg),
    caption,
  );
  show(0);
}

async function loadEpic() {
  setState(epicOut, "loading", "Pointing the camera at Earth…");
  setStatus("epic", "loading");
  try {
    let items;
    try {
      items = await getJSON(`${NASA_API}/EPIC/api/natural?api_key=${encodeURIComponent(sessionKey)}`);
    } catch (first) {
      if (first.status === 429 || first.status === 403) throw first;
      items = await getJSON(EPIC_FALLBACK); // NASA's own EPIC server, no key needed
    }
    if (!Array.isArray(items) || !items.length) throw new Error("No recent EPIC images are available right now.");
    renderEpic(items);
    setStatus("epic", "ok", `${items.length} images`);
  } catch (err) {
    setState(epicOut, "error", err.message);
    setStatus("epic", "fail");
  }
}

/* ---------- NASA Image Library ---------- */

const libOut = $("#libOut");
const libMore = $("#libMore");
let libNext = null;

function libCards(items) {
  return items.map((it, i) => {
    const d = (it.data || [])[0] || {};
    const links = it.links || [];
    const thumb = safeUrl((links.find((l) => l.rel === "preview") || links.find((l) => l.render === "image"))?.href);
    if (!thumb || !d.nasa_id) return null;
    return el("a", {
      class: "card tilt", "data-tilt": "7", style: `--d:${Math.min(i, 11) * 0.05}s`,
      href: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`, target: "_blank", rel: "noopener",
    },
      el("div", { class: "thumb" }, el("img", { src: thumb, alt: d.title || "", loading: "lazy" })),
      el("div", { class: "cap" }, d.title || d.nasa_id,
        el("small", { text: [d.center, (d.date_created || "").slice(0, 10)].filter(Boolean).join(" · ") })),
    );
  }).filter(Boolean);
}

async function searchLibrary(url, append = false) {
  if (!append) { setState(libOut, "loading", "Searching the archive…"); setStatus("lib", "loading"); }
  libMore.hidden = true;
  try {
    const data = await getJSON(url);
    const coll = data.collection || {};
    const cards = libCards(coll.items || []);
    if (!append) libOut.replaceChildren();
    if (!cards.length && !append) {
      setState(libOut, "empty", "No images matched. Try a broader word like “Moon” or “galaxy”.");
      setStatus("lib", "ok");
      return;
    }
    libOut.append(...cards);
    reveal(cards);
    libNext = safeUrl((coll.links || []).find((l) => l.rel === "next")?.href);
    libMore.hidden = !libNext;
    setStatus("lib", "ok", coll.metadata?.total_hits != null ? `${fmtNum(coll.metadata.total_hits)} results` : "");
  } catch (err) {
    if (append) libOut.append(el("div", { class: "error", text: err.message }));
    else { setState(libOut, "error", err.message); setStatus("lib", "fail"); }
  }
}

$("#libForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#libQ").value.trim();
  if (!q) return;
  searchLibrary(`${IMAGES_API}?q=${encodeURIComponent(q)}&media_type=image&page_size=24`);
});
libMore.addEventListener("click", () => libNext && searchLibrary(libNext, true));

/* ---------- API key dialog ---------- */

const keyDialog = $("#keyDialog");
const keyInput = $("#keyInput");
$("#keyBtn").addEventListener("click", () => {
  keyInput.value = sessionKey === "DEMO_KEY" ? "" : sessionKey;
  keyDialog.showModal();
});
keyDialog.addEventListener("close", () => {
  if (keyDialog.returnValue !== "save") return;
  const k = keyInput.value.trim();
  if (k && !/^[A-Za-z0-9_]{6,64}$/.test(k)) return; // ignore obviously malformed input
  setKey(k);
  loadNeo();
  loadEpic();
});

/* ---------- start ---------- */

loadApod(null).catch(() => {});
loadNeo();
loadEpic();
searchLibrary(`${IMAGES_API}?q=${encodeURIComponent($("#libQ").value)}&media_type=image&page_size=24`);
