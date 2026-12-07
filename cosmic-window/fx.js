/* Cosmic Window — interface effects: 3D tilt, cursor spotlight, scroll reveal,
 * active nav link and scroll progress. Everything degrades to a plain page. */
"use strict";
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canObserve = "IntersectionObserver" in window;

  /* ---- scroll reveal (hidden state only exists when the `fx` class is set) ---- */
  let revealIO = null;
  if (!reduced && canObserve) {
    root.classList.add("fx");
    revealIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const n = e.target;
        revealIO.unobserve(n);
        n.classList.add("in");
        // hand the element back to its normal styles so hover/tilt transitions aren't slowed down
        setTimeout(() => n.classList.remove("reveal", "in"), 1200);
      }
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll(".reveal").forEach((n) => revealIO.observe(n));
  }
  /* Deep links (…/#game): the page grows after load (images, API content), so the browser's
   * jump lands short and the target would stay hidden. Re-jump once things settle and make sure
   * the target and anything already scrolled past is visible. */
  const showNow = (n) => { n.classList.add("in"); setTimeout(() => n.classList.remove("reveal", "in"), 1200); };
  const settle = () => {
    if (!revealIO) return;
    const id = decodeURIComponent(location.hash.slice(1));
    const t = id && document.getElementById(id);
    if (t) {
      const prev = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      t.scrollIntoView({ block: "start" });
      root.style.scrollBehavior = prev;
      if (t.classList.contains("reveal")) { revealIO.unobserve(t); showNow(t); }
    }
    document.querySelectorAll(".reveal:not(.in)").forEach((n) => {
      if (n.getBoundingClientRect().top < window.innerHeight * 0.9) { revealIO.unobserve(n); showNow(n); }
    });
  };
  if (location.hash.length > 1) {
    const go = () => { settle(); setTimeout(settle, 900); setTimeout(settle, 2500); };
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  }
  window.CosmicFX = {
    reveal(nodes) {
      if (!revealIO) return;
      for (const n of [].concat(nodes)) {
        if (!n) continue;
        n.classList.add("reveal");
        revealIO.observe(n);
      }
    },
  };

  /* ---- 3D tilt on .tilt, spotlight on .panel (event delegation: works for dynamic content) ---- */
  if (!reduced) {
    let cur = null;
    const reset = (n) => { n.style.transform = ""; n.classList.remove("is-tilting"); };
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !(e.target instanceof Element)) return;
      const panel = e.target.closest(".panel");
      if (panel) {
        const r = panel.getBoundingClientRect();
        panel.style.setProperty("--mx", `${e.clientX - r.left}px`);
        panel.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const t = e.target.closest(".tilt");
      if (cur && cur !== t) reset(cur);
      cur = t;
      if (!t) return;
      const r = t.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const max = Number(t.dataset.tilt) || 9;
      t.style.transform = `perspective(900px) rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg) translateZ(0)`;
      t.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      t.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      t.classList.add("is-tilting");
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { if (cur) { reset(cur); cur = null; } });
  }

  /* ---- active nav link ---- */
  const links = [...document.querySelectorAll(".pill-nav a")];
  if (canObserve && links.length) {
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const navIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => a.classList.remove("active"));
        byId.get(e.target.id)?.classList.add("active");
      }
    }, { rootMargin: "-40% 0px -55% 0px" });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) navIO.observe(s); });
    const hero = document.querySelector(".hero");
    if (hero) new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) links.forEach((a) => a.classList.remove("active"));
    }, { rootMargin: "-40% 0px -55% 0px" }).observe(hero);
  }

  /* ---- scroll progress ---- */
  const bar = document.getElementById("progress");
  if (bar) {
    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
})();
