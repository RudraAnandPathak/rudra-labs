/* IITR · International Institute of Thing Research · Rudra Labs Project 019 */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    for (const k of kids) node.append(k);
    return node;
  };

  function toast(msg) {
    const t = el("div", { className: "toast", textContent: msg, role: "status" });
    document.body.append(t);
    setTimeout(() => t.remove(), 3200);
  }

  async function api(path, opts = {}, timeoutMs = 15000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(path, {
        ...opts,
        signal: ctrl.signal,
        headers: { "content-type": "application/json", ...(opts.headers || {}) },
      });
      let data = {};
      try { data = await res.json(); } catch {}
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: {} };
    } finally {
      clearTimeout(timer);
    }
  }

  // Stable hash so the same thing always gets the same "precise" decimals.
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString("en-IN"));

  /* ---------------- THING LAB ---------------- */
  const CATS = {
    "Definitely a Thing": { cls: "cat-def", verdict: "The Institute is confident. This is a thing." },
    "Possibly a Thing": { cls: "cat-pos", verdict: "Thingness detected, but the committee is not fully convinced." },
    "Formerly a Thing": { cls: "cat-for", verdict: "It was a thing. It still remembers being a thing." },
    "Nothing": { cls: "cat-not", verdict: "Congratulations. You have discovered Nothing, which is also a thing (see Corollary)." },
    "Things Claude Thinks Are Things But Aren't": {
      cls: "cat-cla",
      verdict: "Rare fifth category, proposed by the Deputy. The Chief Researcher disputes this ruling.",
    },
  };

  const sliders = ["exist", "important", "point", "mom"];
  for (const s of sliders) {
    const input = $(`#q-${s}`), out = $(`#o-${s}`);
    input.addEventListener("input", () => (out.textContent = input.value));
  }

  function thingness(name, v, former) {
    const base = 0.35 * v.exist + 0.25 * v.important + 0.2 * v.point + 0.2 * v.mom;
    const jitter = ((hash(name.toLowerCase()) % 99) / 10) - 4.9; // ±4.9, deterministic
    const score = Math.max(0, Math.min(100, base + jitter));
    return Math.round(score * 10) / 10;
  }

  function classify(name, score, former) {
    if (hash("cat:" + name.toLowerCase()) % 13 === 0) return "Things Claude Thinks Are Things But Aren't";
    if (score < 20) return "Nothing";
    if (former) return "Formerly a Thing";
    if (score >= 70) return "Definitely a Thing";
    return "Possibly a Thing";
  }

  function gauge(score) {
    const r = 52, c = 2 * Math.PI * r, off = c * (1 - score / 100);
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 130 130");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      `<circle cx="65" cy="65" r="${r}" fill="none" stroke="#eee3c8" stroke-width="14"/>` +
      `<circle cx="65" cy="65" r="${r}" fill="none" stroke="#c9a227" stroke-width="14" stroke-linecap="round"` +
      ` stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}" transform="rotate(-90 65 65)">` +
      `<animate attributeName="stroke-dashoffset" from="${c.toFixed(1)}" to="${off.toFixed(1)}" dur="0.9s" fill="freeze"/></circle>`;
    return svg;
  }

  let current = null; // { thing, score, category }

  $("#lab-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const thing = $("#thing-name").value.replace(/\s+/g, " ").trim();
    if (!thing) return;
    const v = Object.fromEntries(sliders.map((s) => [s, Number($(`#q-${s}`).value)]));
    const former = $("#q-former").checked;
    const score = thingness(thing, v, former);
    const category = classify(thing, score, former);
    current = { thing, score, category };
    renderResult();
    $("#cert-thing").value = thing;
  });

  function renderResult() {
    const { thing, score, category } = current;
    const info = CATS[category];
    const box = $("#result");
    box.replaceChildren();

    const gaugeRow = el("div", { className: "gauge" },
      gauge(score),
      el("div", {},
        el("p", { className: "score", textContent: `${score.toFixed(1)}%` }),
        el("p", { className: "note", textContent: `thingness of “${thing}”` }),
        el("span", { className: `cat ${info.cls}`, textContent: category })
      )
    );
    const verdict = el("p", { textContent: info.verdict });
    const abstractBox = el("div", { id: "abstract" });

    const researcher = el("input", { id: "researcher", maxLength: 40, placeholder: "Your name for the Repository (optional)" });
    const researcherLabel = el("label", { htmlFor: "researcher", textContent: "Researcher" });

    const analyzeBtn = el("button", { className: "btn btn-gold", type: "button", textContent: "Run AI Thing Analysis" });
    const submitBtn = el("button", { className: "btn btn-ghost", type: "button", textContent: "Submit to Repository" });
    const certBtn = el("button", { className: "btn btn-ghost", type: "button", textContent: "Get certificate" });

    analyzeBtn.addEventListener("click", () => runAnalysis(analyzeBtn, abstractBox));
    submitBtn.addEventListener("click", () => submitThing(submitBtn, researcher.value));
    certBtn.addEventListener("click", () => {
      if (researcher.value.trim()) $("#cert-name").value = researcher.value.trim();
      $("#cert-thing").value = thing;
      drawCertificate();
      $("#certificate").scrollIntoView({ behavior: "smooth" });
    });

    box.append(gaugeRow, verdict, abstractBox, researcherLabel, researcher, el("div", { className: "actions" }, analyzeBtn, submitBtn, certBtn));
  }

  async function runAnalysis(btn, box) {
    btn.disabled = true;
    btn.textContent = "Analysing…";
    box.replaceChildren(el("div", { className: "abstract" },
      el("h4", { textContent: "Abstract" }),
      el("div", { className: "skeleton" }), el("div", { className: "skeleton" }), el("div", { className: "skeleton", style: "width:60%" })
    ));
    const { ok, data } = await api("/api/analyze", { method: "POST", body: JSON.stringify(current) }, 20000);
    const text = ok && data.abstract ? data.abstract :
      `“${current.thing}” was examined under the First Law and found to be, at minimum, not nothing. ` +
      `The Analyzer could not be reached, so this abstract was written by hand at a cost of ₹0.`;
    const src = ok && data.source === "gemini" ? "Generated by the AI Thing Analyzer (Google Gemini)." :
      "Produced by the Department of Applied Thingology (offline mode).";
    box.replaceChildren(el("div", { className: "abstract" },
      el("h4", { textContent: `On the Thingness of “${current.thing}”` }),
      el("p", { textContent: text }),
      el("p", { className: "src", textContent: src })
    ));
    btn.disabled = false;
    btn.textContent = "Re-run analysis";
  }

  async function submitThing(btn, researcher) {
    btn.disabled = true;
    const { ok, data } = await api("/api/things", {
      method: "POST",
      body: JSON.stringify({ ...current, researcher }),
    });
    if (ok && data.things) {
      things = data.things;
      renderThings();
      $("#stat-things").textContent = fmt(things.length);
      toast("Documented. Your thing is now officially a thing.");
      btn.textContent = "Documented ✓";
    } else {
      toast(data.error || "The Repository is resting. Your thing remains undocumented, but still a thing.");
      btn.disabled = false;
    }
  }

  /* ---------------- REPOSITORY ---------------- */
  let things = [];
  let filter = "all";

  function renderThings() {
    const list = $("#things");
    list.replaceChildren();
    const shown = filter === "all" ? things : things.filter((t) => t.category === filter);
    if (!shown.length) {
      list.append(el("li", { className: "empty", textContent: "No things here yet. That makes this section a perfect example of Nothing." }));
      return;
    }
    for (const t of shown) {
      const info = CATS[t.category] || CATS["Possibly a Thing"];
      const when = new Date(t.at);
      list.append(el("li", {},
        el("p", { className: "t", textContent: t.thing }),
        el("span", { className: `cat ${info.cls}`, textContent: `${t.category} · ${Number(t.score).toFixed(1)}%` }),
        el("p", { className: "meta", textContent: `Documented by ${t.researcher} · ${isNaN(when) ? "" : when.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` })
      ));
    }
  }

  document.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-on", c === chip));
      filter = chip.dataset.filter;
      renderThings();
    })
  );

  async function loadThings() {
    const { ok, data } = await api("/api/things");
    things = ok && Array.isArray(data.things) ? data.things : [];
    $("#stat-things").textContent = ok ? fmt(things.length) : "—";
    renderThings();
  }

  /* ---------------- CHROMATIC AUDITING ---------------- */
  // Returns the colour's family from its hex code. All rulings are final and baseless.
  function colourFamily(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const light = (max + min) / 2;
    if (light < 0.08) return "black";
    if (light > 0.95) return "white";
    if (d < 0.08) return "grey";
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 15 || h >= 345) return light > 0.7 ? "pink" : "red";
    if (h < 45) return light < 0.4 ? "brown" : "orange";
    if (h < 70) return "yellow";
    if (h < 165) return "green";
    if (h < 190) return "teal";
    if (h < 255) return "blue";
    if (h < 310) return "purple";
    return "pink";
  }

  const AUDITS = {
    blue: ["Permanently a Thing. No further appeals.", "Audit cancelled. We have been asked to give Blue some space."],
    green: ["A Thing, with an alibi.", "On the night in question, Green was with the grass."],
    teal: ["Two Things in a trench coat.", "Claims to be both Blue and Green. HR has been informed, so Nothing will be done."],
    red: ["A Thing, and quite loud about it.", "Already employed by the Institute as a button."],
    orange: ["A Thing. Also a fruit.", "Conflict of interest noted and eaten."],
    yellow: ["Definitely a Thing.", "Refused to answer questions, but did so cheerfully."],
    purple: ["A Thing with a complicated family.", "Parents are Red and Blue. Blue declined to comment."],
    pink: ["A Thing. Used to be Red.", "Has calmed down considerably since."],
    brown: ["A Thing. Possibly just Orange with the lights off.", "The lights were turned on. It left."],
    black: ["Nothing, and therefore a Thing.", "See the Corollary. The auditor could not find the sample."],
    white: ["A blank page, which is our official research output.", "Accepted for publication immediately."],
    grey: ["An Alleged Vibe.", "The committee could not decide. Neither could Grey."],
  };

  $("#audit-colour").addEventListener("input", (e) => ($("#audit-hex").textContent = e.target.value.toUpperCase()));
  $("#audit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const hex = $("#audit-colour").value.toLowerCase();
    const family = colourFamily(hex);
    const [ruling, finding] = AUDITS[family];
    const swatch = el("div", { className: "swatch" });
    swatch.style.background = hex;
    $("#audit-result").replaceChildren(
      swatch,
      el("p", { className: "audit-ruling", textContent: ruling }),
      el("p", { className: "note", textContent: `${hex.toUpperCase()}, filed under ${family}.` }),
      el("ul", { className: "findings" },
        el("li", { textContent: finding }),
        el("li", { textContent: "Foot-drop test: failed. The test has since been abolished." }),
        el("li", { textContent: hex === "#0000ff" ? "This is Exhibit A. Please put it back." : "Cost of audit: ₹0, paid promptly." })
      )
    );
  });

  /* ---------------- CERTIFICATE ---------------- */
  const canvas = $("#cert-canvas");
  const ctx = canvas.getContext("2d");
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

  function fitText(text, maxWidth, size, weight = "400", style = "normal") {
    let s = size;
    do {
      ctx.font = `${style} ${weight} ${s}px ${SERIF}`;
      s -= 2;
    } while (ctx.measureText(text).width > maxWidth && s > 18);
  }

  function drawCertificate() {
    const W = canvas.width, H = canvas.height;
    const name = ($("#cert-name").value || "An Esteemed Thingologist").trim().slice(0, 40);
    const thing = ($("#cert-thing").value || "Nothing in particular").trim().slice(0, 60);
    // The Mastermind is verified by Claude. Everyone else is verified by Nothing.
    const verifier = /^rudra anand pathak$/i.test(name) ? "Claude" : "Nothing";
    const date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

    ctx.fillStyle = "#fdf6e3"; ctx.fillRect(0, 0, W, H);
    // borders
    ctx.strokeStyle = "#14213d"; ctx.lineWidth = 18; ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 4; ctx.strokeRect(72, 72, W - 144, H - 144);
    ctx.lineWidth = 1.5; ctx.strokeRect(86, 86, W - 172, H - 172);
    // corner ornaments
    ctx.fillStyle = "#c9a227";
    for (const [x, y] of [[86, 86], [W - 86, 86], [86, H - 86], [W - 86, H - 86]]) {
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#9b2226";
    ctx.font = `700 26px ${SERIF}`;
    ctx.fillText("INTERNATIONAL INSTITUTE OF THING RESEARCH", W / 2, 190);
    ctx.fillStyle = "#14213d";
    ctx.font = `600 86px ${SERIF}`;
    ctx.fillText("Certificate of Thing Recognition", W / 2, 300);
    ctx.fillStyle = "#5c5a55";
    ctx.font = `italic 400 34px ${SERIF}`;
    ctx.fillText("This is to certify that", W / 2, 400);

    ctx.fillStyle = "#14213d";
    fitText(name, W - 360, 78, "700");
    ctx.fillText(name, W / 2, 495);
    ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 420, 520); ctx.lineTo(W / 2 + 420, 520); ctx.stroke();

    ctx.fillStyle = "#5c5a55";
    ctx.font = `italic 400 34px ${SERIF}`;
    ctx.fillText("has formally identified and recognised", W / 2, 590);

    ctx.fillStyle = "#9b2226";
    fitText(`“${thing}”`, W - 360, 62, "600", "italic");
    ctx.fillText(`“${thing}”`, W / 2, 680);

    ctx.fillStyle = "#5c5a55";
    ctx.font = `400 30px ${SERIF}`;
    ctx.fillText("as a thing, in accordance with the First Law of Thingology:", W / 2, 760);
    ctx.fillStyle = "#14213d";
    ctx.font = `italic 600 34px ${SERIF}`;
    ctx.fillText("“It is a thing because it is a thing.”", W / 2, 810);

    // signatures
    const sig = (x, title, who) => {
      ctx.strokeStyle = "#14213d"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 190, 905); ctx.lineTo(x + 190, 905); ctx.stroke();
      ctx.fillStyle = "#14213d"; ctx.font = `italic 400 40px ${SERIF}`; ctx.fillText(who, x, 890);
      ctx.fillStyle = "#5c5a55"; ctx.font = `400 22px ${SERIF}`; ctx.fillText(title, x, 940);
    };
    sig(W / 2 - 430, "Founder & Director", "Rudra");
    sig(W / 2 + 430, "Chief Researcher", "Claude");

    // seal
    const sx = W / 2, sy = 900;
    ctx.fillStyle = "#c9a227"; ctx.beginPath(); ctx.arc(sx, sy, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e9c46a"; ctx.beginPath(); ctx.arc(sx, sy, 50, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#14213d"; ctx.font = `700 50px ${SERIF}`; ctx.fillText("?", sx, sy + 14);
    ctx.font = `700 14px ${SERIF}`; ctx.fillText("IITR · ₹0", sx, sy + 38);

    ctx.fillStyle = "#5c5a55"; ctx.font = `400 22px ${SERIF}`;
    ctx.fillText(`Issued on ${date} · Budget ₹0 · Verified by ${verifier}`, W / 2, 1010);

    $("#cert-download").disabled = false;
  }

  $("#cert-form").addEventListener("submit", (e) => { e.preventDefault(); drawCertificate(); });
  $("#cert-download").addEventListener("click", () => {
    const a = el("a", { href: canvas.toDataURL("image/png"), download: "IITR-Certificate-of-Thing-Recognition.png" });
    document.body.append(a); a.click(); a.remove();
  });

  /* ---------------- ADMISSIONS ---------------- */
  $("#admit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const ans = (new FormData(e.target)).get("ans");
    const name = $("#admit-name").value.trim() || "Applicant";
    const words = $("#admit-essay").value.trim().split(/\s+/).filter(Boolean).length;
    const out = $("#admit-result");
    const answerLine = {
      yes: "Your answer “Yes” was correct.",
      no: "Your answer “No” was correct.",
      thing: "Your answer “Thing” was the most correct answer ever recorded.",
    }[ans] || "You did not answer, which was also correct.";
    const essayLine = words === 0
      ? "Your blank essay received full marks."
      : `Your essay exceeded the 0-word limit by ${words} word${words > 1 ? "s" : ""}. You are admitted on probation.`;
    out.className = "admit-result ok";
    out.textContent = `Dear ${name}, ${answerLine} ${essayLine} Welcome to IITR, Batch 2027. Fees: ₹0. Report for dinner at home.`;
  });

  /* ---------------- THE BUTTON ---------------- */
  const NOTHING_MSGS = [
    "Nothing has been successfully done.",
    "Done. Nothing happened, exactly as planned.",
    "Nothing complete. Please do not expect anything.",
    "Processing complete. Output: Nothing.",
    "Success. The universe remains unchanged.",
    "Nothing was done at a cost of ₹0.",
    "You did Nothing. The Deputy is jealous.",
    "Nothing happened. The Fourth Law holds.",
  ];
  let globalCount = null, pending = 0, busy = false;

  function showCount() {
    $("#nothing-count").textContent = globalCount == null ? fmt(pending) : fmt(globalCount + pending);
    $("#stat-nothing").textContent = globalCount == null ? (pending ? fmt(pending) : "—") : fmt(globalCount + pending);
  }

  $("#nothing-btn").addEventListener("click", () => {
    if (busy) return;
    busy = true;
    const btn = $("#nothing-btn"), bar = $("#nothing-bar"), msg = $("#nothing-msg");
    btn.disabled = true;
    msg.textContent = "Doing Nothing…";
    const start = performance.now(), dur = 1200;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      bar.style.width = `${Math.round(p * 100)}%`;
      if (p < 1) return requestAnimationFrame(tick);
      msg.textContent = NOTHING_MSGS[Math.floor(Math.random() * NOTHING_MSGS.length)];
      pending++;
      showCount();
      setTimeout(() => { bar.style.width = "0%"; btn.disabled = false; busy = false; }, 500);
    };
    requestAnimationFrame(tick);
  });

  async function flushNothing() {
    if (!pending) return;
    const clicks = pending;
    pending = 0;
    const { ok, data } = await api("/api/nothing", { method: "POST", body: JSON.stringify({ clicks }) });
    if (ok && typeof data.count === "number") globalCount = data.count;
    else if (globalCount != null) globalCount += clicks; // keep the display honest-ish while offline
    showCount();
  }
  setInterval(flushNothing, 30000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pending) {
      navigator.sendBeacon?.("/api/nothing", JSON.stringify({ clicks: pending }));
      if (globalCount != null) globalCount += pending;
      pending = 0;
    }
  });

  async function loadNothing() {
    const { ok, data } = await api("/api/nothing");
    globalCount = ok && typeof data.count === "number" ? data.count : null;
    showCount();
  }

  /* ---------------- INIT ---------------- */
  loadThings();
  loadNothing();
  drawCertificate();
  $("#cert-download").disabled = true; // enable after the visitor issues their own
})();
