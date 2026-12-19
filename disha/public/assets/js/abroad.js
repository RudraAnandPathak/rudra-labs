import { trackVisit, track, esc, $, $$, store } from "./common.js";
import { usList, US_BAND_LABEL, TIER_LABEL, bandLabel, essayStats, RUBRIC } from "./abroad-engine.js";

trackVisit("abroad");

const PRESETS = {
  "Ivy League": ["Brown University", "Columbia University in the City of New York", "Cornell University", "Dartmouth College", "Harvard University", "University of Pennsylvania", "Princeton University", "Yale University"],
  "Strong CS": ["Massachusetts Institute of Technology", "Stanford University", "Carnegie Mellon University", "University of California-Berkeley", "University of Illinois Urbana-Champaign", "Georgia Institute of Technology-Main Campus", "University of Michigan-Ann Arbor", "University of Washington-Seattle Campus", "Purdue University-Main Campus", "The University of Texas at Austin"],
  "Liberal arts": ["Williams College", "Amherst College", "Swarthmore College", "Pomona College", "Bowdoin College", "Wellesley College", "Middlebury College", "Grinnell College", "Colby College", "Hamilton College"],
};
const state = { tab: "chances", colleges: null, list: [], student: null };
const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));
const saved = (k, d) => { try { return JSON.parse(store.get(k) || "null") ?? d; } catch { return d; } };

$$(".tabs button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

function setTab(tab) {
  state.tab = tab;
  history.replaceState(null, "", `#${tab}`);
  $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  ({ chances: renderChances, essay: renderEssay, hook: renderHook })[tab]();
}

/* ======================= Chances ======================= */
async function renderChances() {
  const s = saved("disha_abroad", { sat: "", grades: "", board: "CBSE", major: "Computer Science", activities: "", needAid: true, edChoice: "", picks: ["Brown University"] });
  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="card">
      <h3>1 · Your profile</h3>
      <div class="controls">
        <div><label for="sat">SAT (optional)</label><input type="number" id="sat" min="400" max="1600" step="10" value="${esc(s.sat)}" placeholder="e.g. 1520"></div>
        <div><label for="grades">Class 11/12 % (or predicted)</label><input type="number" id="grades" min="0" max="100" step="0.1" value="${esc(s.grades)}" placeholder="e.g. 94"></div>
        <div><label for="board">Board</label><select id="board">${["CBSE", "ICSE / ISC", "IB", "State board", "Cambridge (A-Level)", "Other"].map((b) => `<option ${b === s.board ? "selected" : ""}>${b}</option>`).join("")}</select></div>
        <div><label for="major">Intended major</label><input type="text" id="major" value="${esc(s.major)}"></div>
      </div>
      <div style="margin-top:14px"><label for="activities">Top activities &amp; achievements (for the AI report — a few lines)</label>
        <textarea id="activities" rows="3" maxlength="900" placeholder="e.g. Founded a studio that built 19 web apps; research on AI literacy among 300 students; organised a national student hackathon…">${esc(s.activities)}</textarea></div>
      <label style="display:flex; gap:8px; align-items:center; margin-top:12px"><input type="checkbox" id="needAid" ${s.needAid ? "checked" : ""}> I will need financial aid</label>
    </div>

    <div class="card" style="margin-top:18px">
      <h3>2 · Your college list</h3>
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center">
        <div style="position:relative; flex:1; min-width:260px">
          <input type="text" id="search" placeholder="Search 1,400+ US colleges…" autocomplete="off">
          <div id="suggest" class="suggest" hidden></div>
        </div>
        ${Object.keys(PRESETS).map((p) => `<button class="btn btn-ghost" type="button" data-preset="${esc(p)}">+ ${esc(p)}</button>`).join("")}
      </div>
      <div id="picks" class="pick-chips" style="margin-top:14px"></div>
      <div style="margin-top:16px; display:grid; grid-template-columns:1fr 1fr; gap:14px" class="ed-row">
        <div><label for="edChoice">Early Decision choice (optional)</label><select id="edChoice"></select></div>
      </div>
      <div style="margin-top:18px"><button class="btn btn-primary" id="go" type="button">Check my chances →</button></div>
    </div>
    <div id="out"></div>
  </div>`;

  if (!state.colleges) state.colleges = (await (await fetch("/data/abroad/colleges.json")).json()).colleges;
  state.picks = new Set(s.picks.filter((n) => state.colleges.some((c) => c.n === n)));
  const drawPicks = () => {
    $("#picks").innerHTML = [...state.picks].map((n) => `<span class="chip">${esc(n)}<button type="button" aria-label="Remove ${esc(n)}" data-rm="${esc(n)}">×</button></span>`).join("") || '<span class="muted small">No colleges yet — search or add a preset.</span>';
    $$("#picks [data-rm]").forEach((b) => b.addEventListener("click", () => { state.picks.delete(b.dataset.rm); drawPicks(); }));
    const ed = $("#edChoice").value || s.edChoice;
    $("#edChoice").innerHTML = `<option value="">None</option>${[...state.picks].map((n) => `<option ${n === ed ? "selected" : ""}>${esc(n)}</option>`).join("")}`;
  };
  drawPicks();

  const search = $("#search");
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    const box = $("#suggest");
    if (q.length < 2) { box.hidden = true; return; }
    const hits = state.colleges.filter((c) => c.n.toLowerCase().includes(q) || (c.slug || "").includes(q)).slice(0, 8);
    box.hidden = !hits.length;
    box.innerHTML = hits.map((c) => `<button type="button" data-add="${esc(c.n)}">${esc(c.n)}<span>${c.admit}% · ${esc(c.st || "")}</span></button>`).join("");
    $$("#suggest [data-add]").forEach((b) => b.addEventListener("click", () => { if (state.picks.size < 25) state.picks.add(b.dataset.add); search.value = ""; box.hidden = true; drawPicks(); }));
  });
  $$("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    for (const n of PRESETS[b.dataset.preset]) if (state.colleges.some((c) => c.n === n) && state.picks.size < 25) state.picks.add(n);
    drawPicks();
  }));
  $("#go").addEventListener("click", runChances);
}

function readStudent() {
  return {
    sat: Number($("#sat").value) || null,
    grades: Number($("#grades").value) || null,
    board: $("#board").value,
    major: $("#major").value.trim(),
    activities: $("#activities").value.trim(),
    needAid: $("#needAid").checked,
    edChoice: $("#edChoice").value,
  };
}

async function runChances() {
  const student = readStudent();
  store.set("disha_abroad", JSON.stringify({ ...student, picks: [...state.picks] }));
  if (!state.picks.size) return alert("Add at least one college.");
  track("abroad_chances", "abroad", String(state.picks.size));
  state.rating = null;
  const hasActivities = student.activities.length >= 30;
  drawChances(student, hasActivities ? "loading" : "none");
  $("#out").scrollIntoView({ behavior: "smooth", block: "start" });
  if (!hasActivities) return;
  try {
    const res = await fetch("/api/abroad/activities", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ activities: student.activities, major: student.major }) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Couldn't rate your activities.");
    state.rating = data.rating;
    drawChances({ ...student, ecTier: data.rating.tier }, "done");
  } catch (e) {
    drawChances(student, "error", e.message);
  }
}

function drawChances(student, ecState, ecError) {
  const chosen = state.colleges.filter((c) => state.picks.has(c.n));
  const list = usList(student, chosen).sort((a, b) => a.admit - b.admit);
  state.list = list;
  state.student = student;

  // Suggestions that fit this profile and aren't on the list yet (affordable ones first when aid is needed).
  const pool = usList(student, state.colleges.filter((c) => !state.picks.has(c.n) && c.sat25 && c.ug >= 1500 && (!/computer/i.test(student.major) || c.cs)));
  const suggest = (band) => pool.filter((c) => c.band === band).sort((a, b) => (a.aidRisk - b.aidRisk) || a.admit - b.admit).slice(0, 6);
  const count = (b) => list.filter((c) => c.band === b).length;
  const competitive = list.filter((c) => c.sub === "competitive").length;
  const longShot = list.filter((c) => c.band === "reach" && c.sub !== "competitive").length;
  const risky = list.filter((c) => c.aidRisk && c.band !== "reach");
  const affordableSafe = list.filter((c) => !c.aidRisk && c.band !== "reach").length;

  $("#out").innerHTML = `
  <div class="${ecState === "done" ? "" : "reveal"}" style="margin-top:20px">
    ${activitiesCard(ecState, ecError)}
    ${competitive ? `<div class="notice good" style="margin-top:18px"><b>You're a competitive applicant at ${competitive} of the most selective colleges in the US.</b> That's what a stellar profile looks like at this level. "Reach" means nobody can count on these colleges — not that you shouldn't apply. Every year they admit students exactly like you; give yourself several shots and back them up with Targets and Likelies.</div>` : ""}
    <div class="grid" style="grid-template-columns:repeat(4,1fr); margin-top:18px" id="usTiles">
      ${[
        ["competitive", "Competitive reach", competitive, "≈10–20% estimated — your profile fits who they admit", "likely"],
        ["longshot", "Long shot", longShot, "under 10% estimated — possible, don't count on it", "reach"],
        ["target", "Target", count("target"), "20–50% estimated", "likely"],
        ["likely", "Likely", count("likely"), "50%+ estimated", "safe"],
      ].map(([, label, n, hint, cls]) => `<div class="card stat band-tile band-${cls}"><div class="k">${label}</div><div class="v">${n}</div><div class="small muted">${hint}</div></div>`).join("")}
    </div>
    ${student.ecTier ? `<p class="small muted" style="margin:10px 0 0">Bands include your activities rating: <b>${TIER_LABEL[student.ecTier]}</b> (tier ${student.ecTier} of 4).</p>` : ""}
    ${risky.length ? `<div class="notice" style="margin-top:14px"><b>Affordability warning:</b> ${risky.length} of your Target/Likely colleges ${risky.length === 1 ? "is a public university" : "are public universities"} (${risky.map((c) => esc(c.n)).join(", ")}). They give little or no need-based aid to international students, so they are not real safeties if you need aid. Affordable Target/Likely options on your list: <b>${affordableSafe}</b>.</div>` : ""}
    ${competitive ? "" : hopeNote(list)}
    ${!count("likely") ? `<div class="notice" style="margin-top:14px">Your list has no Likely colleges. A balanced list usually has 2–3 of each band — see the suggestions below.</div>` : ""}

    <div class="grid" style="margin-top:18px">${list.map(collegeCard).join("")}</div>

    <div class="card" style="margin-top:18px">
      <h3>Colleges that fit your numbers</h3>
      <p class="small muted" style="margin-top:-4px">Not on your list yet · ${/computer/i.test(student.major) ? "offer Computer Science · " : ""}1,500+ undergraduates${student.needAid ? " · private colleges first (more aid for internationals)" : ""}.</p>
      <div class="grid grid-2">
        <div><h4 style="font-family:var(--body); font-size:.9rem">Targets</h4>${suggest("target").map(suggestRow).join("") || '<p class="small muted">Add an SAT score to see targets.</p>'}</div>
        <div><h4 style="font-family:var(--body); font-size:.9rem">Likelies</h4>${suggest("likely").map(suggestRow).join("") || '<p class="small muted">Add an SAT score to see likelies.</p>'}</div>
      </div>
    </div>

    <div id="aiReport" class="card ai" style="margin-top:18px">
      <div class="ai-tag">✦ AI counsellor</div>
      <p class="small" style="margin-top:8px">Get an in-depth read of your list: balance, Early Decision strategy, aid reality for internationals and what to improve in the time left.</p>
      <button class="btn btn-primary" id="getReport" type="button">Write my counselling report →</button> <span class="tiny muted">Takes up to a minute.</span>
    </div>
  </div>`;
  $$("[data-add-s]").forEach((b) => b.addEventListener("click", () => { state.picks.add(b.dataset.addS); renderChancesKeep(); }));
  $("#getReport").addEventListener("click", requestAbroadReport);
}

function hopeNote(list) {
  const reaches = list.filter((c) => c.band === "reach");
  if (reaches.length < Math.ceil(list.length / 2)) return "";
  const comp = reaches.filter((c) => c.sub === "competitive");
  const best = [...reaches].sort((a, b) => b.est.pct - a.est.pct)[0];
  return `<div class="notice info" style="margin-top:14px"><b>Read this before you lose hope.</b> "Reach" doesn't mean "no" — these colleges admit thousands of students every year, and many are from India. It means no one can count on them, however strong. ${comp.length ? `${comp.length} of your reaches are <b>competitive</b> (≈10%+ estimated) — you look like the students they admit.` : ""} ${best ? `Your best reach right now is <b>${esc(best.n)}</b> at ≈${best.est.pct}%. ` : ""}Apply to the reaches you love, and pair them with a few Targets and Likelies so you're guaranteed good options.</div>`;
}

function activitiesCard(ecState, ecError) {
  if (ecState === "none") return `<div class="notice info">Add your activities in step 1 to include them in your bands — the AI rates them on a fixed 4-level scale.</div>`;
  if (ecState === "loading") return `<div class="card ai"><div class="ai-tag">✦ Rating your activities</div><p class="small muted" style="margin-top:8px">Bands below use academics only until the rating arrives…</p><div class="skeleton"><i></i><i></i><i></i></div></div>`;
  if (ecState === "error") return `<div class="notice">${esc(ecError)} Bands below use academics only.</div>`;
  const r = state.rating;
  const lvlPill = { international: "live", national: "live", state: "info", school: "medium", personal: "low" };
  return `<div class="card ai">
    <div style="display:grid; grid-template-columns:auto 1fr; gap:22px; align-items:center" class="score-head">
      <div class="dial" style="--v:${(5 - r.tier) * 25}; --c:${r.tier <= 2 ? "var(--green)" : r.tier === 3 ? "var(--accent)" : "var(--amber)"}"><span style="font-size:1.4rem">${TIER_LABEL[r.tier]}</span><small>tier ${r.tier} of 4</small></div>
      <div><div class="ai-tag">✦ Activities rating</div>
        <p class="headline" style="margin:6px 0">${esc(r.spike)}</p>
        <p class="small" style="margin:0">${esc(r.why)}</p></div>
    </div>
    <div class="table-scroll" style="margin-top:14px"><table class="prio-table" style="min-width:560px">
      <thead><tr><th>Activity</th><th>Level</th><th>Evidence</th><th>Note</th></tr></thead>
      <tbody>${r.items.map((i) => `<tr><td><b>${esc(i.activity)}</b></td><td><span class="pill ${lvlPill[i.level]}">${esc(i.level)}</span></td><td>${esc(i.evidence)}</td><td class="small">${esc(i.note)}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="grid grid-3" style="margin-top:14px">
      <div><h4 style="font-family:var(--body)">Strengths</h4><ul class="small">${r.strengths.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div><h4 style="font-family:var(--body)">Gaps</h4><ul class="small">${r.gaps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div><h4 style="font-family:var(--body)">How to raise your tier</h4><ul class="small">${r.raiseTier.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>
    <p class="tiny muted" style="margin:8px 0 0">The AI only gives the tier. How the tier moves each band is a fixed rule, shown in each college's reasons.</p>
  </div>`;
}

function renderChancesKeep() {
  // Re-draw chips + recompute without losing typed inputs.
  const st = readStudent();
  store.set("disha_abroad", JSON.stringify({ ...st, picks: [...state.picks] }));
  renderChances().then(() => runChances());
}

function satBar(c, sat) {
  if (!c.sat25) return `<div class="small muted">No published SAT range</div>`;
  const lo = 1000, hi = 1600;
  const x = (v) => `${((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 100}%`;
  return `<div class="satbar" aria-label="SAT middle 50% ${c.sat25} to ${c.sat75}">
    <div class="mid" style="left:${x(c.sat25)}; width:calc(${x(c.sat75)} - ${x(c.sat25)})"></div>
    ${sat ? `<div class="you" style="left:${x(sat)}" title="You: ${sat}"></div>` : ""}
  </div><div class="tiny muted" style="display:flex; justify-content:space-between"><span>1000</span><span>middle 50%: ${c.sat25}–${c.sat75}${sat ? ` · you ${sat}` : ""}</span><span>1600</span></div>`;
}

function collegeCard(c) {
  const cls = { reach: "medium", target: "info", likely: "live" }[c.band];
  const e = c.est;
  const shown = e.factors.filter((f) => f.kind !== "base");
  return `<div class="card college">
    <div style="display:flex; justify-content:space-between; gap:12px; align-items:start; flex-wrap:wrap">
      <div><h3 style="margin-bottom:2px">${esc(c.n)}</h3><div class="small muted">${esc(c.city || "")}, ${esc(c.st || "")} · ${esc(c.ctl || "")} · ${fmt(c.ug)} undergrads · ${c.admit}% admitted (${esc(c.src || "")})${c.nbi ? ' · <b style="color:var(--green)">need-blind for internationals</b>' : ""}</div></div>
      <div style="text-align:right"><span class="pill ${cls}" style="font-size:.85rem">${bandLabel(c)}</span>${c.aidRisk ? '<div><span class="pill high" style="margin-top:6px">Aid risk</span></div>' : ""}
        <div class="stat" style="padding:4px 0 0"><div class="v" style="font-size:1.7rem">≈${e.pct}%<small> your chance</small></div></div><div class="tiny muted">likely range ${e.low}–${e.high}%</div></div>
    </div>
    <div style="margin-top:10px">${satBar(c, state.student.sat)}</div>
    <details class="calc" style="margin-top:10px">
      <summary>How we got ≈${e.pct}%</summary>
      <div class="calc-body">
        <div class="calc-row"><span>Start: ${c.admit}% of all applicants are admitted</span><b>${c.admit}%</b></div>
        ${shown.map((f) => `<div class="calc-row"><span>${esc(f.label)}</span><b>${esc(f.value)}</b></div>`).join("")}
        <div class="calc-row total"><span>Your profile multiplies the odds by</span><b>×${e.multiplier}</b></div>
        <div class="calc-row total"><span>Estimated chance (range)</span><b>≈${e.pct}% (${e.low}–${e.high}%)</b></div>
        <p class="tiny muted" style="margin:8px 0 0">Odds = chance ÷ (1 − chance). We multiply the college's odds by your profile factors, then convert back. Bands: Likely 50%+, Target 20–50%, Reach under 20%; colleges admitting under 25% are never shown as Likely. The factors are judgement-based estimates of how readers weigh profiles, not college data.</p>
      </div>
    </details>
    <ul class="small" style="margin:10px 0 0">${c.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
    ${c.levers.length ? `<div class="small" style="margin-top:8px"><b>What would move this up:</b> ${c.levers.map(esc).join(" · ")}</div>` : ""}
    <div class="tiny muted" style="margin-top:8px">${c.net ? `Average net price (US families): $${fmt(c.net)}/yr` : ""}${c.intlAid ? ` · Average aid to international students who got aid: $${fmt(c.intlAid)}` : ""}</div>
  </div>`;
}

function suggestRow(c) {
  return `<div class="suggest-row"><div><b>${esc(c.n)}</b><div class="tiny muted">${c.admit}% admitted · SAT ${c.sat25}–${c.sat75}${c.nbi ? " · need-blind intl" : ""}</div></div><button class="btn btn-ghost" type="button" data-add-s="${esc(c.n)}">Add</button></div>`;
}

async function requestAbroadReport() {
  const box = $("#aiReport");
  box.innerHTML = `<div class="ai-tag">✦ Reading your list</div><p class="small muted" style="margin-top:8px">This takes up to a minute — the counsellor is reading every college on your list.</p><div class="skeleton" style="margin-top:12px"><i></i><i></i><i></i><i></i><i></i></div>`;
  try {
    const res = await fetch("/api/abroad/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ student: { ...state.student, ecTier: state.student.ecTier || null, spike: state.rating?.spike || "" }, list: state.list.map((c) => ({ n: c.n, admit: c.admit, sat25: c.sat25, sat75: c.sat75, band: c.band, sub: c.sub, est: c.est.pct, aidRisk: c.aidRisk, ctl: c.ctl, st: c.st, nbi: c.nbi })) }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Couldn't write the report.");
    const r = data.report;
    box.innerHTML = `<div class="reveal">
      <div class="ai-tag">✦ In-depth counselling report</div>
      <p class="headline">${esc(r.headline)}</p>
      <h3>Is your list balanced?</h3><p>${esc(r.balance)}</p>
      <h3>Your profile, honestly</h3>${r.profile.split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join("")}
      <h3>Early Decision / Early Action</h3><p>${esc(r.edStrategy)}</p>
      ${r.perCollege.length ? `<h3>College by college</h3>${r.perCollege.map((p) => `<div class="prio-card"><h4>${esc(p.name)}</h4><div class="small">${esc(p.note)}</div></div>`).join("")}` : ""}
      <h3>Financial aid reality</h3><p>${esc(r.aid)}</p>
      <h3>What your essays must prove</h3><p>${esc(r.essays)}</p>
      <div class="grid grid-2">
        <div><h3>Do this next</h3><ol>${r.improve.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>
        <div><h3>Avoid</h3><ul>${r.warnings.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      </div>
      <p class="tiny muted">Bands come from published numbers and fixed rules, not from the AI. Specific facts the AI mentions (e.g. how many internationals a college admits, essay requirements) are not from Disha’s data — check them on each college’s website. No tool can predict a holistic admissions decision.</p>
    </div>`;
  } catch (e) {
    box.innerHTML = `<div class="ai-tag">✦ AI counsellor</div><div class="notice" style="margin-top:12px">${esc(e.message)}</div><button class="btn btn-ghost" style="margin-top:12px" id="retryAi" type="button">Try again</button>`;
    $("#retryAi").addEventListener("click", requestAbroadReport);
  }
}

/* ======================= Essay review ======================= */
const ESSAY_TYPES = [["personal", "Common App personal statement"], ["why_us", "Why us (college supplement)"], ["why_major", "Why this major"], ["activity", "Activity / extracurricular"], ["community", "Community / identity"], ["short", "Short answer"], ["other", "Other"]];
const PRIVACY = `Your essay is sent once to Google Gemini for analysis and is <b>not stored</b> by Disha. On Gemini's free tier Google may use submitted text to improve its products, so leave out anything you wouldn't want shared.`;

function renderEssay() {
  const s = saved("disha_essay", { type: "personal", college: "", prompt: "", limit: 650, essay: "" });
  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="card">
      <div class="controls" style="grid-template-columns:1.2fr 1fr .6fr">
        <div><label for="etype">Essay type</label><select id="etype">${ESSAY_TYPES.map(([v, l]) => `<option value="${v}" ${v === s.type ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div><label for="college">College (for supplements)</label><input type="text" id="college" value="${esc(s.college)}" placeholder="e.g. Brown University"></div>
        <div><label for="limit">Word limit</label><input type="number" id="limit" min="0" max="2000" value="${esc(s.limit)}"></div>
      </div>
      <div style="margin-top:14px"><label for="eprompt">Prompt</label><textarea id="eprompt" rows="2" maxlength="800" placeholder="Paste the exact prompt">${esc(s.prompt)}</textarea></div>
      <div style="margin-top:14px"><label for="essay">Your essay</label><textarea id="essay" rows="16" maxlength="9000" placeholder="Paste your draft here">${esc(s.essay)}</textarea>
        <div class="small muted" id="liveStats" style="margin-top:6px"></div></div>
      <p class="tiny muted" style="margin-top:10px">${PRIVACY}</p>
      <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:center"><button class="btn btn-primary" id="grade" type="button">Read it like an admissions officer →</button><span class="tiny muted">Feedback only — it will never rewrite your essay.</span></div>
    </div>
    <div id="essayOut"></div>
  </div>`;
  const live = () => {
    const st = essayStats($("#essay").value, $("#limit").value);
    $("#liveStats").innerHTML = `${st.words} words${st.limit ? ` / ${st.limit}` : ""}${st.overLimit ? ' · <b style="color:var(--red)">over the limit</b>' : ""} · ${st.paragraphs} paragraphs${st.cliches.length ? ` · <span style="color:var(--amber)">${st.cliches.length} cliché${st.cliches.length > 1 ? "s" : ""}: ${st.cliches.map(esc).join(", ")}</span>` : ""}`;
  };
  ["essay", "limit"].forEach((id) => $(`#${id}`).addEventListener("input", live));
  live();
  $("#grade").addEventListener("click", gradeEssay);
}

async function gradeEssay() {
  const payload = { type: $("#etype").value, college: $("#college").value.trim(), prompt: $("#eprompt").value.trim(), limit: Number($("#limit").value) || 0, essay: $("#essay").value };
  store.set("disha_essay", JSON.stringify(payload));
  const out = $("#essayOut");
  const btn = $("#grade");
  btn.disabled = true;
  out.innerHTML = `<div class="card ai" style="margin-top:18px"><div class="ai-tag">✦ Reading your essay</div><p class="small muted" style="margin-top:8px">Scoring six dimensions, finding your strongest and weakest lines…</p><div class="skeleton"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;
  out.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const res = await fetch("/api/abroad/essay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!data.ok) throw Object.assign(new Error(data.error || "Couldn't grade the essay."), { stats: data.stats });
    renderEssayReport(data.report, data.stats, payload.essay);
  } catch (e) {
    out.innerHTML = `<div class="card" style="margin-top:18px"><div class="notice error">${esc(e.message)}</div>${e.stats ? statsBlock(e.stats) : ""}</div>`;
  } finally {
    btn.disabled = false;
  }
}

function statsBlock(st) {
  return `<div class="grid" style="grid-template-columns:repeat(4,1fr); margin-top:14px" id="essayStats">
    <div class="stat card"><div class="k">Words</div><div class="v">${st.words}${st.limit ? `<small> / ${st.limit}</small>` : ""}</div>${st.overLimit ? '<div class="small" style="color:var(--red)">Over the limit</div>' : st.underUsed ? '<div class="small muted">Under 75% of the limit</div>' : ""}</div>
    <div class="stat card"><div class="k">Avg sentence</div><div class="v">${st.avgSentence}<small> words</small></div><div class="small muted">${st.longSentences} over 35 words</div></div>
    <div class="stat card"><div class="k">Clichés</div><div class="v">${st.cliches.length}</div><div class="small muted">${st.cliches.map(esc).join(", ") || "none found"}</div></div>
    <div class="stat card"><div class="k">Repeated words</div><div class="v" style="font-size:1.1rem; line-height:1.5">${st.repeated.map((r) => `${esc(r.word)}×${r.n}`).join(", ") || "—"}</div></div>
  </div>`;
}

function highlight(essay, flags) {
  let html = esc(essay);
  flags.forEach((f, i) => {
    const q = esc(f.quote);
    const idx = html.indexOf(q);
    if (idx >= 0) html = `${html.slice(0, idx)}<mark data-i="${i + 1}" title="${esc(f.issue)}">${q}<sup>${i + 1}</sup></mark>${html.slice(idx + q.length)}`;
  });
  return html.replace(/\n/g, "<br>");
}

function renderEssayReport(r, st, essay) {
  const color = r.overall >= 75 ? "var(--green)" : r.overall >= 55 ? "var(--accent)" : r.overall >= 40 ? "var(--amber)" : "var(--red)";
  $("#essayOut").innerHTML = `
  <div class="reveal" style="margin-top:18px">
    <div class="card ai">
      <div style="display:grid; grid-template-columns:auto 1fr; gap:24px; align-items:center" class="score-head">
        <div class="dial" style="--v:${r.overall}; --c:${color}"><span>${r.overall}</span><small>/100</small></div>
        <div><div class="ai-tag">✦ Admissions reader's verdict</div><p class="headline" style="margin:6px 0">${esc(r.summary)}</p>
        <p class="small" style="margin:0"><b>What the reader remembers:</b> ${esc(r.remember)}</p></div>
      </div>
      <p class="tiny muted" style="margin-top:12px">Overall = a fixed weighted formula of the six scores below. Typical first drafts land in the 30s–50s; above 80 is rare.</p>
      <div class="bars" style="margin-top:12px">
        ${RUBRIC.map((x) => `<div class="rubric"><div class="bar-row" style="grid-template-columns:150px 1fr 48px"><span><b>${x.label}</b> <span class="tiny muted">${x.weight}%</span></span><div class="bar-track"><div class="bar-fill" style="width:${(r.scores[x.key] / 7) * 100}%"></div></div><span class="val">${r.scores[x.key]}/7</span></div><div class="small muted" style="margin:2px 0 6px">${esc(r.why[x.key])}</div></div>`).join("")}
      </div>
    </div>

    ${statsBlock(st)}

    <div class="grid grid-2" style="margin-top:18px">
      ${r.strongest ? `<div class="card"><div class="eyebrow" style="color:var(--green)">Strongest line</div><blockquote class="q-quote">“${esc(r.strongest.quote)}”</blockquote><p class="small">${esc(r.strongest.why)}</p></div>` : ""}
      ${r.weakest ? `<div class="card"><div class="eyebrow" style="color:var(--red)">Weakest line</div><blockquote class="q-quote">“${esc(r.weakest.quote)}”</blockquote><p class="small">${esc(r.weakest.why)}</p></div>` : ""}
    </div>

    <div class="card" style="margin-top:18px">
      <h3>The three revisions that matter most</h3>
      <ol>${r.priorities.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
      <div class="grid grid-2" style="margin-top:10px">
        <div><h4 style="font-family:var(--body)">Could anyone else have written this?</h4><p class="small"><span class="pill ${r.replaceable.verdict === "unique" ? "live" : r.replaceable.verdict === "generic" ? "high" : "medium"}">${esc(r.replaceable.verdict || "—")}</span> ${esc(r.replaceable.explain)}</p></div>
        <div><h4 style="font-family:var(--body)">Does it answer the prompt?</h4><p class="small">${esc(r.promptCheck)}</p></div>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <h3>Line-by-line (${r.flags.length})</h3>
      <div class="essay-split">
        <div class="essay-view">${highlight(essay, r.flags)}</div>
        <ol class="flag-list">${r.flags.map((f) => `<li><span class="pill medium">${esc(f.issue)}</span> <span class="small">“${esc(f.quote)}”</span><div class="small" style="margin-top:4px">${esc(f.comment)}</div></li>`).join("")}</ol>
      </div>
    </div>
  </div>`;
}

/* ======================= Hook test ======================= */
function renderHook() {
  const s = saved("disha_hook", { type: "Common App personal statement", topic: "", opening: "" });
  $("#panel").innerHTML = `
  <div class="reveal">
    <div class="card">
      <h3>Would an admissions officer keep reading?</h3>
      <p class="small muted" style="margin-top:-4px">Paste only your first one to three sentences. You get a verdict, four scores and directions to try — never a rewritten line.</p>
      <div class="controls" style="grid-template-columns:1fr 1.4fr">
        <div><label for="htype">Essay type</label><select id="htype">${ESSAY_TYPES.map(([, l]) => `<option ${l === s.type ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div><label for="topic">What is the essay about? (one line, optional)</label><input type="text" id="topic" maxlength="200" value="${esc(s.topic)}"></div>
      </div>
      <div style="margin-top:14px"><label for="opening">Your opening</label><textarea id="opening" rows="4" maxlength="700">${esc(s.opening)}</textarea><div class="small muted" id="hookLive" style="margin-top:6px"></div></div>
      <p class="tiny muted">${PRIVACY}</p>
      <button class="btn btn-primary" id="testHook" type="button">Test my hook →</button>
    </div>
    <div id="hookOut"></div>
  </div>`;
  const live = () => {
    const st = essayStats($("#opening").value);
    $("#hookLive").innerHTML = `${st.words} words · ${st.sentences} sentence${st.sentences === 1 ? "" : "s"}${st.cliches.length ? ` · <span style="color:var(--amber)">cliché: ${st.cliches.map(esc).join(", ")}</span>` : ""}`;
  };
  $("#opening").addEventListener("input", live);
  live();
  $("#testHook").addEventListener("click", testHook);
}

async function testHook() {
  const payload = { type: $("#htype").value, topic: $("#topic").value.trim(), opening: $("#opening").value.trim() };
  store.set("disha_hook", JSON.stringify(payload));
  const out = $("#hookOut");
  out.innerHTML = `<div class="card ai" style="margin-top:18px"><div class="skeleton"><i></i><i></i><i></i></div></div>`;
  try {
    const res = await fetch("/api/abroad/hook", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Couldn't test the hook.");
    const r = data.report;
    const verdictColor = { yes: "var(--green)", maybe: "var(--amber)", no: "var(--red)" }[r.keepReading];
    out.innerHTML = `<div class="card ai reveal" style="margin-top:18px">
      <div style="display:grid; grid-template-columns:auto 1fr; gap:24px; align-items:center" class="score-head">
        <div class="dial" style="--v:${r.score}; --c:${verdictColor}"><span style="font-size:1.4rem">${{ yes: "Yes", maybe: "Maybe", no: "No" }[r.keepReading]}</span><small>keep reading?</small></div>
        <div><div class="ai-tag">✦ Hook type: ${esc(r.hookType)}</div><p class="headline" style="margin:6px 0">${esc(r.verdict)}</p>
        ${data.stats.cliches.length ? `<p class="small" style="color:var(--amber); margin:0">Cliché detected: ${data.stats.cliches.map(esc).join(", ")}</p>` : ""}</div>
      </div>
      <div class="bars" style="margin-top:16px">${Object.entries(r.scores).map(([k, v]) => `<div class="bar-row" style="grid-template-columns:150px 1fr 48px"><span style="text-transform:capitalize"><b>${k}</b></span><div class="bar-track"><div class="bar-fill" style="width:${(v / 7) * 100}%"></div></div><span class="val">${v}/7</span></div>`).join("")}</div>
      <div class="grid grid-2" style="margin-top:16px">
        <div><h3>What works</h3><ul>${r.works.map((x) => `<li>${esc(x)}</li>`).join("") || "<li>—</li>"}</ul></div>
        <div><h3>What hurts</h3><ul>${r.hurts.map((x) => `<li>${esc(x)}</li>`).join("") || "<li>—</li>"}</ul></div>
      </div>
      <h3>Directions to try (write them yourself)</h3><ol>${r.directions.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
      <h3>Traps to avoid</h3><ul>${r.avoid.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    </div>`;
  } catch (e) {
    out.innerHTML = `<div class="card" style="margin-top:18px"><div class="notice error">${esc(e.message)}</div></div>`;
  }
}

// Start after all module-level constants exist.
setTab(["essay", "hook"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "chances");
