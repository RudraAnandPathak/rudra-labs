import { trackVisit, track, esc, $, $$, store } from "./common.js";
import { LEVELS, blueprint, buildPlan, chapterList } from "./planner.js";

trackVisit("boards");

const SECTION_COLORS = ["#3337a8", "#5b5fc7", "#e07b24", "#22835a", "#8a4fb3", "#c2413a"];
const state = { index: null, cls: "12", subject: null, tab: "blueprint", likely: {}, ratings: {}, lastPlan: null };

init();

async function init() {
  state.index = await (await fetch("/data/cbse/index.json")).json();
  $("#dataNote").textContent = `Unit marks from the CBSE curriculum ${state.index.session}. Coming soon: ${state.index.comingSoon.join(", ")}.`;
  $$(".seg button").forEach((b) => b.addEventListener("click", () => setClass(b.dataset.class)));
  $$(".tabs button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

  // Deep links: /boards/#c12-physics/plan
  const [sid, tab] = location.hash.slice(1).split("/");
  const cls = sid?.startsWith("c10") ? "10" : "12";
  setClass(cls, false);
  if (sid && findSubject(sid)) await openSubject(sid, tab || "blueprint");
}

function findSubject(id) {
  for (const c of Object.keys(state.index.classes)) for (const s of state.index.classes[c]) if (s.id === id) return s;
  return null;
}

function setClass(cls, reset = true) {
  state.cls = cls;
  $$(".seg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.class === cls)));
  const list = state.index.classes[cls];
  $("#subjects").innerHTML = list
    .map((s) => `<button class="subject-btn" type="button" data-id="${s.id}" aria-pressed="${state.subject?.id === s.id}">
        <strong>${esc(s.name)}</strong><span class="muted small">Theory ${s.theory} marks · code ${s.code}</span></button>`)
    .join("");
  $$("#subjects .subject-btn").forEach((b) => b.addEventListener("click", () => openSubject(b.dataset.id, state.tab)));
  if (reset && state.subject && !state.subject.id.startsWith(`c${cls}`)) {
    state.subject = null;
    $("#workspace").hidden = true;
    $("#empty").hidden = false;
  }
}

async function openSubject(id, tab = "blueprint") {
  const res = await fetch(`/data/cbse/${id}.json`);
  if (!res.ok) return;
  state.subject = await res.json();
  state.ratings = loadRatings(id);
  $$("#subjects .subject-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
  $("#workspace").hidden = false;
  $("#empty").hidden = true;
  track("subject_open", "boards", id);
  setTab(["blueprint", "likely", "plan"].includes(tab) ? tab : "blueprint");
  $("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
}

function setTab(tab) {
  state.tab = tab;
  $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  if (!state.subject) return;
  history.replaceState(null, "", `#${state.subject.id}/${tab}`);
  if (tab === "blueprint") renderBlueprint();
  if (tab === "likely") renderLikely();
  if (tab === "plan") renderPlanner();
}

/* ---------- Blueprint ---------- */
function renderBlueprint() {
  const s = state.subject;
  const bp = blueprint(s);
  track("blueprint_view", "boards", s.id);
  const maxUnit = Math.max(...s.units.map((u) => u.marks));
  const paper = bp.pattern
    .map((p, i) => {
      const m = p.count * p.marks;
      return `<div style="flex:${m}; background:${SECTION_COLORS[i % SECTION_COLORS.length]}" title="Section ${p.section}: ${m} marks">${p.section}<span>${m}</span></div>`;
    })
    .join("");

  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="grid grid-3" style="grid-template-columns:repeat(4,1fr)" id="bpStats">
      <div class="card stat"><div class="k">Theory paper</div><div class="v">${s.theory}<small> marks</small></div></div>
      <div class="card stat"><div class="k">Questions</div><div class="v">${bp.questionCount}</div></div>
      <div class="card stat"><div class="k">Duration</div><div class="v">${esc(s.duration.replace(" hours", ""))}<small> hours</small></div></div>
      <div class="card stat"><div class="k">Top ${bp.topCount} chapters</div><div class="v">${bp.topShare}<small>% of marks</small></div></div>
    </div>

    <div class="grid grid-2" style="margin-top:18px">
      <div class="card">
        <h3>Where the marks are</h3>
        <p class="muted small">Official unit-wise marks for the theory paper.</p>
        <div class="bars">
          ${s.units
            .map((u) => `<div class="bar-row"><span>${esc(u.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${(u.marks / maxUnit) * 100}%"></div></div><span class="val">${u.marks}</span></div>`)
            .join("")}
        </div>
      </div>
      <div class="card">
        <h3>How the paper is built</h3>
        <p class="muted small">Section-wise structure (per the CBSE sample-paper design).</p>
        <div class="paper" role="img" aria-label="Paper sections by marks">${paper}</div>
        <table class="legend-table">
          <thead><tr><th>Section</th><th>Questions</th><th>Marks</th><th>Type</th></tr></thead>
          <tbody>${bp.pattern
            .map((p, i) => `<tr><td><span class="dot" style="display:inline-block;color:${SECTION_COLORS[i % SECTION_COLORS.length]};margin-right:8px"></span>${p.section}</td><td class="num">${p.count} × ${p.marks}</td><td class="num"><b>${p.count * p.marks}</b></td><td>${esc(p.type)}</td></tr>`)
            .join("")}</tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <div style="display:flex; justify-content:space-between; align-items:end; flex-wrap:wrap; gap:10px">
        <div><h3 style="margin-bottom:4px">Chapters, ranked by marks</h3>
        <p class="muted small" style="margin:0">Where a unit has several chapters, its marks are split evenly — marked “est.”</p></div>
        <button class="btn btn-accent" type="button" data-go="plan">Build my plan →</button>
      </div>
      <div class="chapter-list" style="margin-top:16px">
        ${bp.chapters
          .map((c) => `<div class="chapter"><div><h4>${esc(c.name)}</h4><div class="meta">${esc(c.unit)}</div></div>
            <div style="display:flex; gap:8px; align-items:center"><span class="pill ${c.tier}">${c.tier === "high" ? "High weight" : c.tier === "medium" ? "Medium" : "Lower"}</span><b>~${c.marks}${c.estimated ? '<span class="muted tiny"> est.</span>' : ""}</b></div>
            <div class="topics">${c.topics.map(esc).join(" · ")}</div></div>`)
          .join("")}
      </div>
    </div>
  </div>`;
  $('[data-go="plan"]').addEventListener("click", () => setTab("plan"));
  fixStatGrid();
}

function fixStatGrid() {
  const g = $("#bpStats");
  if (g && innerWidth < 760) g.style.gridTemplateColumns = "1fr 1fr";
}

/* ---------- High-yield topics (Gemini, cached per chapter) ---------- */
function renderLikely() {
  const s = state.subject;
  const chapters = chapterList(s);
  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="notice info" style="margin-bottom:18px">These are <b>AI-generated study predictions</b> based on the official syllabus and how CBSE usually asks each chapter. Nobody knows the real paper — use this to prioritise, not to skip chapters.</div>
    <div class="likely-grid">
      <div class="card" style="padding:16px">
        <h3 style="font-size:1.05rem">Choose a chapter</h3>
        <div class="chapter-pick">${chapters
          .map((c) => `<button type="button" data-ch="${esc(c.name)}" aria-pressed="false">${esc(c.name)}<span>~${c.marks}${c.estimated ? " est." : ""}</span></button>`)
          .join("")}</div>
      </div>
      <div id="likelyOut" class="card"><h3>Pick a chapter</h3><p class="muted">You'll get high-yield topics, how each is asked, original practice questions, common mistakes and a last-minute list.</p></div>
    </div>
  </div>`;
  $$(".chapter-pick button").forEach((b) => b.addEventListener("click", () => loadLikely(b.dataset.ch)));
}

async function loadLikely(chapter) {
  const s = state.subject;
  $$(".chapter-pick button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ch === chapter)));
  const out = $("#likelyOut");
  if (innerWidth < 860) out.scrollIntoView({ behavior: "smooth", block: "start" });
  const key = `${s.id}|${chapter}`;
  if (state.likely[key]) return showLikely(state.likely[key], chapter);
  out.innerHTML = `<div class="ai-tag">✦ Analysing ${esc(chapter)}</div><div class="skeleton" style="margin-top:16px"><i></i><i></i><i></i><i></i><i></i><i></i></div>`;
  track("likely_request", "boards", s.id);
  try {
    const res = await fetch("/api/boards/likely", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subjectId: s.id, chapter }) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Something went wrong.");
    state.likely[key] = data.result;
    showLikely(data.result, chapter);
  } catch (e) {
    out.innerHTML = `<div class="notice error">${esc(e.message)}</div>`;
  }
}

function showLikely(r, chapter) {
  $("#likelyOut").innerHTML = `
  <div class="reveal">
    <div class="ai-tag">✦ AI study prediction</div>
    <h2 style="margin-top:8px">${esc(chapter)}</h2>
    <p>${esc(r.overview)}</p>
    <h3>High-yield topics</h3>
    ${r.highYield.map((h) => `<div class="prio-card"><h4>${esc(h.topic)}</h4><div class="small">${esc(h.why)}</div>${h.likelyAs ? `<div class="tiny muted" style="margin-top:4px">Likely as: ${esc(h.likelyAs)}</div>` : ""}</div>`).join("")}
    <h3>How it's asked — and how to score</h3>
    <div class="kv">${r.questionTypes.map((q) => `<b class="small" style="font-family:var(--body);font-size:.9rem">${esc(q.type)}</b><span class="small">${esc(q.tip)}</span>`).join("")}</div>
    <h3>Practice questions</h3>
    ${r.practiceQuestions.map((q) => `<div class="q"><div class="tag">Section ${esc(q.section || "–")} · ${q.marks ?? "–"} mark${q.marks === 1 ? "" : "s"}</div>${esc(q.question)}</div>`).join("")}
    <div class="grid grid-2" style="margin-top:18px">
      <div><h3>Mistakes that cost marks</h3><ul>${r.mistakes.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>
      <div><h3>Night-before list</h3><ul>${r.lastMinute.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>
    </div>
    <p class="tiny muted" style="margin-top:16px">Practice questions are original, written by AI in board style. They are not from a real or leaked paper.</p>
  </div>`;
}

/* ---------- Planner ---------- */
function loadRatings(id) {
  try { return JSON.parse(store.get(`disha_ratings_${id}`) || "{}"); } catch { return {}; }
}
function saveRatings() {
  store.set(`disha_ratings_${state.subject.id}`, JSON.stringify(state.ratings));
  store.set("disha_plan_prefs", JSON.stringify(readControls()));
}

function defaultPrefs() {
  try {
    const p = JSON.parse(store.get("disha_plan_prefs") || "null");
    if (p) return p;
  } catch {}
  return { examDate: "", days: 60, hours: 2, target: "" };
}

function renderPlanner() {
  const s = state.subject;
  const prefs = defaultPrefs();
  const chapters = chapterList(s);
  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="card">
      <h3>1 · Your time</h3>
      <div class="controls">
        <div><label for="examDate">Exam date (optional)</label><input type="date" id="examDate" value="${esc(prefs.examDate)}"></div>
        <div><label for="days">Days left</label><input type="number" id="days" min="1" max="365" value="${esc(prefs.days)}"></div>
        <div><label for="hours">Hours per day for ${esc(s.name)}: <span class="range-val" id="hoursVal">${prefs.hours}</span></label><input type="range" id="hours" min="0.5" max="8" step="0.5" value="${esc(prefs.hours)}"></div>
        <div><label for="target">Target marks (out of ${s.theory})</label><input type="number" id="target" min="0" max="${s.theory}" placeholder="e.g. ${Math.round(s.theory * 0.9)}" value="${esc(prefs.target)}"></div>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; align-items:end">
        <div><h3 style="margin-bottom:4px">2 · Rate every chapter honestly</h3><p class="muted small" style="margin:0">Your ratings are saved on this device only.</p></div>
        <div class="tiny muted">${LEVELS.map((l) => l.label).join(" · ")}</div>
      </div>
      <div class="chapter-list" style="margin-top:14px">
        ${chapters
          .map((c) => {
            const lv = Number(state.ratings[c.name] ?? 1);
            return `<div class="chapter"><div><h4>${esc(c.name)}</h4><div class="meta">~${c.marks} marks${c.estimated ? " (est.)" : ""} · ${esc(c.unit)}</div></div>
            <div class="rate" role="group" aria-label="Level for ${esc(c.name)}" data-ch="${esc(c.name)}">${LEVELS.map((l) => `<button type="button" data-l="${l.id}" aria-pressed="${l.id === lv}">${l.label}</button>`).join("")}</div></div>`;
          })
          .join("")}
      </div>
      <div style="margin-top:20px; display:flex; gap:12px; flex-wrap:wrap" class="no-print">
        <button class="btn btn-primary" id="buildPlan" type="button">Build my plan + AI report →</button>
      </div>
    </div>
    <div id="planOut"></div>
  </div>`;

  $("#hours").addEventListener("input", (e) => ($("#hoursVal").textContent = e.target.value));
  $("#examDate").addEventListener("change", (e) => {
    const d = new Date(e.target.value);
    if (!isNaN(d)) {
      const days = Math.ceil((d - new Date(new Date().toDateString())) / 86400000);
      if (days > 0) $("#days").value = days;
    }
  });
  $$(".rate").forEach((g) =>
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      state.ratings[g.dataset.ch] = Number(b.dataset.l);
      $$("button", g).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      saveRatings();
    })
  );
  $("#buildPlan").addEventListener("click", generatePlan);
}

function readControls() {
  return {
    examDate: $("#examDate")?.value || "",
    days: Number($("#days")?.value) || 60,
    hours: Number($("#hours")?.value) || 2,
    target: $("#target")?.value || "",
  };
}

async function generatePlan() {
  const s = state.subject;
  const c = readControls();
  saveRatings();
  const plan = buildPlan(s, state.ratings, c.days, c.hours, c.target === "" ? undefined : Number(c.target));
  state.lastPlan = plan;
  renderPlan(plan);
  $("#planOut").scrollIntoView({ behavior: "smooth", block: "start" });

  const btn = $("#buildPlan");
  btn.disabled = true;
  const aiBox = $("#aiReport");
  aiBox.innerHTML = `<div class="ai-tag">✦ Writing your in-depth report</div><p class="muted small" style="margin-top:8px">Reading your ratings, the paper design and your plan…</p><div class="skeleton"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`;
  try {
    const res = await fetch("/api/boards/plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subjectId: s.id, ratings: state.ratings, daysLeft: c.days, hoursPerDay: c.hours, target: c.target === "" ? null : Number(c.target) }),
    });
    const data = await res.json();
    if (!data.ok || !data.report) throw new Error(data.error || "The AI report couldn't be generated.");
    renderReport(data.report);
  } catch (e) {
    aiBox.innerHTML = `<div class="ai-tag">✦ AI report</div><div class="notice" style="margin-top:12px">${esc(e.message)}</div><button class="btn btn-ghost" style="margin-top:12px" id="retryAi" type="button">Try the AI report again</button>`;
    $("#retryAi")?.addEventListener("click", generatePlan);
  } finally {
    btn.disabled = false;
  }
}

function renderPlan(p) {
  const total = p.subject.theory;
  const pct = (n) => `${(n / total) * 100}%`;
  const now = p.currentEstimate;
  const then = p.projectedEstimate;
  const tgt = p.target;
  $("#planOut").innerHTML = `
  <div class="reveal" style="margin-top:22px">
    <div class="grid grid-2">
      <div class="card">
        <div class="eyebrow">Score estimate · theory</div>
        <div class="score-compare" style="margin-top:10px">
          <div><div class="muted small">Now</div><div class="stat" style="padding:0"><div class="v">${now.low}–${now.high}<small> / ${total}</small></div></div></div>
          <div class="arrow">→</div>
          <div><div class="muted small">After this plan</div><div class="stat" style="padding:0"><div class="v" style="color:var(--green)">${then.low}–${then.high}<small> / ${total}</small></div></div></div>
        </div>
        <div class="gauge" aria-hidden="true">
          <div class="band now" style="left:${pct(now.low)}; width:${pct(Math.max(1, now.high - now.low))}"></div>
          <div class="band then" style="left:${pct(then.low)}; width:${pct(Math.max(1, then.high - then.low))}"></div>
          ${tgt ? `<div class="tgt" style="left:${pct(tgt.marks)}" title="Target ${tgt.marks}"></div>` : ""}
        </div>
        <div class="gauge-labels"><span>0</span><span>${tgt ? `▮ target ${tgt.marks}` : ""}</span><span>${total}</span></div>
        ${tgt ? `<p class="small" style="margin-top:12px">${tgt.reachable ? `<b style="color:var(--green)">Target ${tgt.marks} is within reach</b> if you follow the plan.` : `<b style="color:var(--red)">Target ${tgt.marks} is ~${tgt.gap} marks above this plan.</b> Add hours per day or start earlier.`}</p>` : ""}
        <p class="tiny muted" style="margin:6px 0 0">Ranges come from your self-ratings, so they are only as honest as your ratings.</p>
      </div>
      <div class="card">
        <div class="eyebrow">Your time</div>
        <div class="grid grid-2" style="gap:6px; margin-top:6px">
          <div class="stat" style="padding:6px 0"><div class="k">Total hours</div><div class="v">${p.totalHours}</div></div>
          <div class="stat" style="padding:6px 0"><div class="k">Needed for all</div><div class="v">${p.hoursNeededAll}</div></div>
        </div>
        <p class="small" style="margin:8px 0 0">${p.timeIsEnough ? "✓ Enough time to cover every chapter, with " + p.revisionHours + " hours kept for papers and revision." : `⚠ Not enough time for everything. The plan covers the chapters that gain the most marks per hour first${p.uncovered.length ? `; these get partial or no time: <b>${p.uncovered.map(esc).join(", ")}</b>` : ""}.`}</p>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; align-items:end">
        <div><h3 style="margin-bottom:4px">Priority order</h3><p class="muted small" style="margin:0">Ranked by marks you can gain per hour of study.</p></div>
        <button class="btn btn-ghost no-print" id="printPlan" type="button">Save as PDF / print</button>
      </div>
      <div class="table-scroll" style="margin-top:12px">
        <table class="prio-table">
          <thead><tr><th>#</th><th>Chapter</th><th>Level</th><th>Marks</th><th>Can gain</th><th>Hours</th><th>Covered</th><th></th></tr></thead>
          <tbody>${p.chapters
            .map((c) => `<tr><td class="num">${c.rank}</td><td><b>${esc(c.name)}</b></td><td>${esc(c.levelLabel)}</td><td class="num">~${c.marks}</td><td class="num">+${c.recoverable}</td><td class="num">${c.allocated} / ${c.hoursNeeded}</td><td class="num"><span class="cov"><i style="width:${c.coverage}%"></i></span>${c.coverage}%</td><td><span class="pill ${c.priority}">${c.priority}</span></td></tr>`)
            .join("")}</tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <h3>Your schedule</h3>
      <div class="phases">${p.schedule.phases.map((ph) => `<div class="phase"><b>${esc(ph.name)}</b><span class="small muted">Day ${ph.from}–${ph.to} · ${ph.days} days</span><div class="small" style="margin-top:6px">${esc(ph.what)}</div></div>`).join("")}</div>
      <h4 style="margin-top:22px; font-family:var(--body); font-size:.95rem">Learning weeks</h4>${p.schedule.spareHoursPerDay > 0 ? `<p class="small muted">New chapters take about ${p.schedule.learnPace} h a day. Use the other ${p.schedule.spareHoursPerDay} h for daily practice questions and revising earlier chapters.</p>` : ""}
      <div class="weeks">${p.schedule.weeks.map((w) => `<div class="week"><h4>Week ${w.week} · day ${w.fromDay}–${w.toDay}</h4>${w.chapters.length ? `<ul>${w.chapters.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : '<span class="small muted">Catch-up and practice</span>'}</div>`).join("")}</div>
    </div>

    <div id="aiReport" class="card ai" style="margin-top:18px"></div>
  </div>`;
  $("#printPlan").addEventListener("click", () => { track("plan_print", "boards", state.subject.id); window.print(); });
}

function renderReport(r) {
  $("#aiReport").innerHTML = `
  <div class="reveal">
    <div class="ai-tag">✦ In-depth AI report</div>
    <p class="headline">${esc(r.headline)}</p>
    ${r.diagnosis.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}
    ${r.targetCheck ? `<div class="notice info">${esc(r.targetCheck)}</div>` : ""}
    <h3>Chapter by chapter</h3>
    ${r.priorities
      .map((p) => `<div class="prio-card"><h4>${esc(p.chapter)}</h4><p class="small" style="margin-bottom:6px">${esc(p.why)}</p>
        ${p.howToStudy.length ? `<div class="small"><b>How to study</b><ul>${p.howToStudy.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        ${p.examAngle ? `<div class="small"><b>How CBSE asks it:</b> ${esc(p.examAngle)}</div>` : ""}
        ${p.mistakes.length ? `<div class="small" style="margin-top:4px"><b>Avoid:</b> ${p.mistakes.map(esc).join(" · ")}</div>` : ""}</div>`)
      .join("")}
    ${r.weeklyFocus.length ? `<h3>Week by week</h3><div class="weeks">${r.weeklyFocus.map((w) => `<div class="week"><h4>Week ${w.week ?? ""}</h4><b class="small">${esc(w.focus)}</b><ul>${w.tasks.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
    ${r.sectionStrategy.length ? `<h3>Attacking each section</h3><div class="kv">${r.sectionStrategy.map((s) => `<b>${esc(s.section)}</b><span class="small">${esc(s.advice)}</span>`).join("")}</div>` : ""}
    ${r.ifShortOnTime ? `<h3>If you run short of time</h3><p>${esc(r.ifShortOnTime)}</p>` : ""}
    <div class="grid grid-2">
      ${r.finalWeek.length ? `<div><h3>Final week</h3><ul>${r.finalWeek.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${r.examDay.length ? `<div><h3>Exam day</h3><ul>${r.examDay.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    </div>
    <p class="tiny muted" style="margin-top:14px">Written by AI from the numbers above. The numbers come from the formula, not the AI.</p>
  </div>`;
}
