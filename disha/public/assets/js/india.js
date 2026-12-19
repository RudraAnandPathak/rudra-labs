import { trackVisit, track, esc, $, $$, store } from "./common.js";
import * as E from "./india-engine.js";

trackVisit("india");

const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
const JEE_CATS = [["OPEN", "General"], ["EWS", "Gen-EWS"], ["OBC-NCL", "OBC-NCL"], ["SC", "SC"], ["ST", "ST"]];
const NEET_CATS = [["Open", "General"], ["EWS", "Gen-EWS"], ["OBC", "OBC"], ["SC", "SC"], ["ST", "ST"]];
const QUOTA_LABEL = { AI: "All India", HS: "Home state", OS: "Other state", AIQ: "All India Quota", OPEN_SEAT: "Open seat", DEEMED: "Deemed (paid)", DU: "DU quota", IPU: "IPU quota" };
const PAGE = 40;

const state = { exam: "jee", ranks: null, josaa: null, mcc: null, list: [], profile: null, prefs: null, filter: { band: "all", type: "all", q: "" }, shown: PAGE };

const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-IN"));
const saved = (k, d) => { try { return JSON.parse(store.get(k) || "null") ?? d; } catch { return d; } };

init();

async function init() {
  state.ranks = await (await fetch("/data/india/ranks.json")).json();
  $$(".seg button").forEach((b) => b.addEventListener("click", () => setExam(b.dataset.exam)));
  const fromHash = location.hash.slice(1);
  setExam(fromHash === "neet" ? "neet" : "jee");
  addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if ((h === "neet" || h === "jee") && h !== state.exam) setExam(h);
  });
}

function setExam(exam) {
  state.exam = exam;
  history.replaceState(null, "", `#${exam}`);
  $$(".seg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.exam === exam)));
  $("#results").innerHTML = "";
  exam === "jee" ? renderJeeForm() : renderNeetForm();
}

const stateOptions = (sel) => STATES.map((s) => `<option ${s === sel ? "selected" : ""}>${esc(s)}</option>`).join("");
const catOptions = (cats, sel) => cats.map(([v, l]) => `<option value="${v}" ${v === sel ? "selected" : ""}>${l}</option>`).join("");

/* ---------------- JEE form ---------------- */
function renderJeeForm() {
  const s = saved("disha_jee", { mode: "marks", physics: "", chemistry: "", maths: "", percentile: "", category: "OPEN", homeState: "Uttar Pradesh", female: false, pwd: false });
  $("#form").innerHTML = `
    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; align-items:end">
      <div><h3 style="margin-bottom:2px">JEE Main → IITs, NITs, IIITs, GFTIs</h3><p class="muted small" style="margin:0">Cutoffs: JoSAA ${state.ranks ? "2024–2026" : ""} official closing ranks.</p></div>
      <div class="seg" role="group" aria-label="Input type" id="jeeMode">
        <button type="button" data-mode="marks" aria-pressed="${s.mode === "marks"}">Section marks</button>
        <button type="button" data-mode="percentile" aria-pressed="${s.mode === "percentile"}">I know my percentile</button>
      </div>
    </div>
    <form id="jeeForm" style="margin-top:18px">
      <div class="controls" id="marksRow" ${s.mode === "marks" ? "" : "hidden"}>
        <div><label for="physics">Physics (out of 100)</label><input type="number" id="physics" min="-25" max="100" value="${esc(s.physics)}" placeholder="e.g. 55"></div>
        <div><label for="chemistry">Chemistry (out of 100)</label><input type="number" id="chemistry" min="-25" max="100" value="${esc(s.chemistry)}" placeholder="e.g. 70"></div>
        <div><label for="maths">Maths (out of 100)</label><input type="number" id="maths" min="-25" max="100" value="${esc(s.maths)}" placeholder="e.g. 45"></div>
        <div><label>Total</label><div class="range-val" id="total">–</div></div>
      </div>
      <div class="controls" id="pctRow" ${s.mode === "percentile" ? "" : "hidden"}>
        <div><label for="percentile">NTA percentile (scorecard)</label><input type="number" id="percentile" step="0.0000001" min="0" max="100" value="${esc(s.percentile)}" placeholder="e.g. 97.8312345"></div>
      </div>
      <div class="controls" style="margin-top:16px">
        <div><label for="category">Category</label><select id="category">${catOptions(JEE_CATS, s.category)}</select></div>
        <div><label for="homeState">Home state (for NIT home-state quota)</label><select id="homeState">${stateOptions(s.homeState)}</select></div>
        <div><label for="categoryRank">Category rank (optional)</label><input type="number" id="categoryRank" min="1" value="${esc(s.categoryRank || "")}" placeholder="from scorecard"></div>
        <div style="display:grid; gap:8px">
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="female" ${s.female ? "checked" : ""}> Female (adds female-only seats)</label>
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="pwd" ${s.pwd ? "checked" : ""}> PwD</label>
        </div>
      </div>
      <div class="controls" id="pwdRow" style="margin-top:12px" ${s.pwd ? "" : "hidden"}>
        <div><label for="pwdRank">PwD category rank</label><input type="number" id="pwdRank" min="1" value="${esc(s.pwdRank || "")}"></div>
      </div>
      <details style="margin-top:16px" ${s.advRank ? "open" : ""}>
        <summary style="cursor:pointer; font-weight:600">Got a JEE Advanced rank? Add it for IITs</summary>
        <div class="controls" style="margin-top:12px">
          <div><label for="advRank">JEE Advanced CRL rank</label><input type="number" id="advRank" min="1" value="${esc(s.advRank || "")}"></div>
          <div><label for="advCategoryRank">Advanced category rank</label><input type="number" id="advCategoryRank" min="1" value="${esc(s.advCategoryRank || "")}"></div>
        </div>
      </details>
      <div style="margin-top:20px; display:flex; gap:12px; flex-wrap:wrap; align-items:center">
        <button class="btn btn-primary" type="submit">Predict my rank &amp; colleges →</button>
        <span class="tiny muted">Your inputs stay on this device.</span>
      </div>
    </form>`;

  const upd = () => {
    const t = ["physics", "chemistry", "maths"].reduce((a, k) => a + (Number($(`#${k}`).value) || 0), 0);
    $("#total").textContent = `${t} / 300`;
  };
  ["physics", "chemistry", "maths"].forEach((k) => $(`#${k}`).addEventListener("input", upd));
  upd();
  $$("#jeeMode button").forEach((b) =>
    b.addEventListener("click", () => {
      $$("#jeeMode button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $("#marksRow").hidden = b.dataset.mode !== "marks";
      $("#pctRow").hidden = b.dataset.mode !== "percentile";
    })
  );
  $("#pwd").addEventListener("change", (e) => ($("#pwdRow").hidden = !e.target.checked));
  $("#jeeForm").addEventListener("submit", (e) => { e.preventDefault(); runJee(); });
}

async function runJee() {
  const mode = $("#jeeMode button[aria-pressed=true]").dataset.mode;
  const input = {
    mode,
    physics: $("#physics").value, chemistry: $("#chemistry").value, maths: $("#maths").value,
    percentile: $("#percentile").value,
    category: $("#category").value,
    categoryRank: $("#categoryRank").value,
    homeState: $("#homeState").value,
    female: $("#female").checked,
    pwd: $("#pwd").checked,
    pwdRank: $("#pwdRank").value,
    advRank: $("#advRank").value,
    advCategoryRank: $("#advCategoryRank").value,
  };
  if (mode === "percentile" && !(Number(input.percentile) > 0)) return alert("Enter your NTA percentile.");
  if (mode === "marks" && ["physics", "chemistry", "maths"].every((k) => input[k] === "")) return alert("Enter your section marks.");
  store.set("disha_jee", JSON.stringify(input));
  showLoading();
  if (!state.josaa) state.josaa = await (await fetch("/data/india/josaa.json")).json();

  const profile = E.jeeProfile(input, state.ranks);
  const prefs = { category: input.category, female: input.female, homeState: input.homeState, pwd: input.pwd, pwdRank: input.pwdRank };
  const list = E.jeeChances(profile, prefs, state.josaa);
  const whatIf = mode === "marks"
    ? [10, 20, 30].map((d) => {
        const p2 = E.jeeProfile({ ...input, maths: (Number(input.maths) || 0) + d }, state.ranks);
        const l2 = E.jeeChances(p2, prefs, state.josaa);
        return { label: `+${d} total marks`, crl: p2.crl.mid, safe: l2.filter((x) => x.band === "safe").length, likely: l2.filter((x) => x.band === "likely").length };
      })
    : [0.8, 0.6, 0.4].map((f) => {
        const p2 = { ...profile, crl: E.scaleRank(profile.crl, f), categoryRank: E.scaleRank(profile.categoryRank, f) };
        const l2 = E.jeeChances(p2, prefs, state.josaa);
        return { label: `rank ×${f} (−${Math.round((1 - f) * 100)}%)`, crl: p2.crl.mid, safe: l2.filter((x) => x.band === "safe").length, likely: l2.filter((x) => x.band === "likely").length };
      });
  Object.assign(state, { list, profile, prefs, whatIf, filter: { band: "all", type: "all", q: "" }, shown: PAGE });
  track("india_jee_predict", "india", input.category);
  renderResults();
  requestReport();
}

/* ---------------- NEET form ---------------- */
function renderNeetForm() {
  const s = saved("disha_neet", { mode: "marks", physics: "", chemistry: "", biology: "", air: "", category: "Open", homeState: "Uttar Pradesh", pwd: false, mbbs: true, bds: false, deemed: false });
  $("#form").innerHTML = `
    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; align-items:end">
      <div><h3 style="margin-bottom:2px">NEET-UG → MBBS &amp; BDS (All-India counselling)</h3><p class="muted small" style="margin:0">Cutoffs: MCC 2026 Round 1 official allotment list.</p></div>
      <div class="seg" role="group" aria-label="Input type" id="neetMode">
        <button type="button" data-mode="marks" aria-pressed="${s.mode === "marks"}">Section marks</button>
        <button type="button" data-mode="air" aria-pressed="${s.mode === "air"}">I know my AIR</button>
      </div>
    </div>
    <form id="neetForm" style="margin-top:18px">
      <div class="controls" id="marksRow" ${s.mode === "marks" ? "" : "hidden"}>
        <div><label for="physics">Physics (out of 180)</label><input type="number" id="physics" min="-45" max="180" value="${esc(s.physics)}"></div>
        <div><label for="chemistry">Chemistry (out of 180)</label><input type="number" id="chemistry" min="-45" max="180" value="${esc(s.chemistry)}"></div>
        <div><label for="biology">Biology (out of 360)</label><input type="number" id="biology" min="-90" max="360" value="${esc(s.biology)}"></div>
        <div><label>Total</label><div class="range-val" id="total">–</div></div>
      </div>
      <div class="controls" id="airRow" ${s.mode === "air" ? "" : "hidden"}>
        <div><label for="air">NEET All India Rank</label><input type="number" id="air" min="1" value="${esc(s.air)}"></div>
      </div>
      <div class="controls" style="margin-top:16px">
        <div><label for="category">Category</label><select id="category">${catOptions(NEET_CATS, s.category)}</select></div>
        <div><label for="homeState">Home state</label><select id="homeState">${stateOptions(s.homeState)}</select></div>
        <div style="display:grid; gap:8px">
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="mbbs" ${s.mbbs ? "checked" : ""}> MBBS</label>
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="bds" ${s.bds ? "checked" : ""}> BDS</label>
        </div>
        <div style="display:grid; gap:8px">
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="deemed" ${s.deemed ? "checked" : ""}> Include deemed (paid) seats</label>
          <label style="display:flex; gap:8px; align-items:center; margin:0"><input type="checkbox" id="pwd" ${s.pwd ? "checked" : ""}> PwD</label>
        </div>
      </div>
      <div style="margin-top:20px; display:flex; gap:12px; flex-wrap:wrap; align-items:center">
        <button class="btn btn-primary" type="submit">Predict my rank &amp; colleges →</button>
        <span class="tiny muted">Covers All-India (MCC) seats only — state quota counselling is separate.</span>
      </div>
    </form>`;
  const upd = () => {
    const t = ["physics", "chemistry", "biology"].reduce((a, k) => a + (Number($(`#${k}`).value) || 0), 0);
    $("#total").textContent = `${t} / 720`;
  };
  ["physics", "chemistry", "biology"].forEach((k) => $(`#${k}`).addEventListener("input", upd));
  upd();
  $$("#neetMode button").forEach((b) =>
    b.addEventListener("click", () => {
      $$("#neetMode button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $("#marksRow").hidden = b.dataset.mode !== "marks";
      $("#airRow").hidden = b.dataset.mode !== "air";
    })
  );
  $("#neetForm").addEventListener("submit", (e) => { e.preventDefault(); runNeet(); });
}

async function runNeet() {
  const mode = $("#neetMode button[aria-pressed=true]").dataset.mode;
  const input = {
    mode,
    physics: $("#physics").value, chemistry: $("#chemistry").value, biology: $("#biology").value,
    air: $("#air").value,
    category: $("#category").value, homeState: $("#homeState").value,
    mbbs: $("#mbbs").checked, bds: $("#bds").checked, deemed: $("#deemed").checked, pwd: $("#pwd").checked,
  };
  if (mode === "air" && !(Number(input.air) > 0)) return alert("Enter your All India Rank.");
  if (mode === "marks" && ["physics", "chemistry", "biology"].every((k) => input[k] === "")) return alert("Enter your section marks.");
  if (!input.mbbs && !input.bds) input.mbbs = true;
  store.set("disha_neet", JSON.stringify(input));
  showLoading();
  if (!state.mcc) state.mcc = await (await fetch("/data/india/mcc.json")).json();

  const profile = E.neetProfile(input, state.ranks);
  const prefs = { category: input.category, pwd: input.pwd, homeState: input.homeState, courses: [input.mbbs && "MBBS", input.bds && "BDS"].filter(Boolean), deemed: input.deemed };
  const list = E.neetChances(profile, prefs, state.mcc);
  const whatIf = mode === "marks"
    ? [10, 20, 40].map((d) => {
        const p2 = E.neetProfile({ ...input, biology: (Number(input.biology) || 0) + d }, state.ranks);
        const l2 = E.neetChances(p2, prefs, state.mcc);
        return { label: `+${d} total marks`, air: p2.air.mid, safe: l2.filter((x) => x.band === "safe").length, likely: l2.filter((x) => x.band === "likely").length };
      })
    : [0.8, 0.6, 0.4].map((f) => {
        const p2 = { ...profile, air: E.scaleRank(profile.air, f) };
        const l2 = E.neetChances(p2, prefs, state.mcc);
        return { label: `rank ×${f}`, air: p2.air.mid, safe: l2.filter((x) => x.band === "safe").length, likely: l2.filter((x) => x.band === "likely").length };
      });
  Object.assign(state, { list, profile, prefs, whatIf, filter: { band: "all", type: "all", q: "" }, shown: PAGE });
  track("india_neet_predict", "india", input.category);
  renderResults();
  requestReport();
}

/* ---------------- Results ---------------- */
function showLoading() {
  $("#results").innerHTML = `<div class="card" style="margin-top:18px"><div class="skeleton"><i></i><i></i><i></i></div><p class="muted small" style="margin:10px 0 0">Loading official cutoff data…</p></div>`;
}

function counts(list) {
  return list.reduce((a, x) => ((a[x.band] = (a[x.band] || 0) + 1), a), { safe: 0, likely: 0, reach: 0, unlikely: 0 });
}

function renderResults() {
  const { profile: p, exam, list, whatIf } = state;
  const c = counts(list);
  const jee = exam === "jee";
  const rankBox = jee
    ? `<div class="card stat"><div class="k">Percentile ${p.total != null ? "(from marks)" : ""}</div><div class="v">${p.total != null ? `${p.percentile.low.toFixed(2)}–${p.percentile.high.toFixed(2)}` : p.percentile.mid.toFixed(4)}</div>${p.total != null ? `<div class="small muted">${p.total}/300 · depends on shift</div>` : ""}</div>
       <div class="card stat"><div class="k">CRL rank (est.)</div><div class="v">${fmt(p.crl.best)}${p.crl.worst !== p.crl.best ? `<small>–${fmt(p.crl.worst)}</small>` : ""}</div><div class="small muted">≈ ${fmt(p.crl.mid)}</div></div>
       <div class="card stat"><div class="k">${p.category === "OPEN" ? "Advanced eligibility" : "Category rank"}</div><div class="v">${p.category === "OPEN" ? (p.qualifiesForAdvanced ? "Likely ✓" : "Below cut-off") : fmt(p.categoryRank.mid)}</div><div class="small muted">${p.category === "OPEN" ? `General cut-off ${p.qualifyingPercentile.toFixed(2)} pct` : p.categoryRank.given ? "from your scorecard" : "estimated (safe side)"}</div></div>
       <div class="card stat"><div class="k">JEE Advanced</div><div class="v">${p.advanced ? fmt(p.advanced.crl) : "—"}</div><div class="small muted">${p.advanced ? "IITs included" : "add rank to include IITs"}</div></div>`
    : `<div class="card stat"><div class="k">Marks</div><div class="v">${p.total != null ? `${p.total}<small> / 720</small>` : "—"}</div></div>
       <div class="card stat"><div class="k">All India Rank ${p.total != null ? "(est.)" : ""}</div><div class="v">${fmt(p.air.best)}${p.air.worst !== p.air.best ? `<small>–${fmt(p.air.worst)}</small>` : ""}</div><div class="small muted">≈ ${fmt(p.air.mid)}</div></div>
       <div class="card stat"><div class="k">Percentile (approx.)</div><div class="v">${p.percentileApprox}</div><div class="small muted">of ${fmt(state.ranks.neet.appeared)} who appeared</div></div>
       <div class="card stat"><div class="k">Data round</div><div class="v">R${state.mcc.round}</div><div class="small muted">MCC ${state.mcc.year} — later rounds go further</div></div>`;

  $("#results").innerHTML = `
  <div class="reveal" style="margin-top:22px">
    <div class="admin-grid">${rankBox}</div>
    ${jee && !p.advanced ? `<div class="notice info" style="margin-top:14px">IIT seats are allotted on JEE Advanced rank, so IITs appear once you add your Advanced rank above.</div>` : ""}

    <div class="grid" style="grid-template-columns:repeat(4,1fr); margin-top:18px" id="bandTiles">
      ${["safe", "likely", "reach", "unlikely"].map((b) => `<button type="button" class="card stat band-tile band-${b}" data-band="${b}"><div class="k">${E.BAND_LABEL[b]}</div><div class="v">${fmt(c[b])}</div><div class="small muted">${bandHint(b)}</div></button>`).join("")}
    </div>

    <div class="card" style="margin-top:18px">
      <h3>How to grow your options</h3>
      <p class="small muted" style="margin-top:-4px">${p.total != null ? "What happens to your list with more total marks (rank depends on the total, so any subject counts):" : "What happens if your rank improves:"}</p>
      <div class="weeks">${whatIf.map((w) => `<div class="week"><h4>${esc(w.label)}</h4><div class="small">${jee ? "CRL" : "AIR"} ≈ <b>${fmt(w.crl ?? w.air)}</b></div><div class="small"><b style="color:var(--green)">${fmt(w.safe)}</b> safe · <b style="color:var(--accent)">${fmt(w.likely)}</b> likely</div></div>`).join("")}</div>
    </div>

    <div class="card" style="margin-top:18px">
      <div style="display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; align-items:end">
        <div><h3 style="margin-bottom:2px">Your college list</h3><p class="small muted" style="margin:0">${jee ? `Closing ranks: JoSAA ${state.josaa.years.latest} round ${state.josaa.years.latestRound} (latest available), compared with ${state.josaa.years.prev} final.` : `Closing ranks: last AIR allotted in MCC ${state.mcc.year} Round ${state.mcc.round}.`} Chance = how far your rank is from the closing rank, allowing for year-to-year movement.${jee ? " ▲ = closed at a higher rank than last year (easier), ▼ = harder." : ""}</p></div>
        <div style="display:flex; gap:8px; flex-wrap:wrap" class="no-print">
          <input type="text" id="q" placeholder="${jee ? "Search institute or branch" : "Search college or state"}" style="width:220px">
          ${jee ? `<select id="type" style="width:auto"><option value="all">All types</option><option>IIT</option><option>NIT</option><option>IIIT</option><option>GFTI</option></select>` : `<select id="type" style="width:auto"><option value="all">All quotas</option><option value="AIQ">All India Quota</option><option value="OPEN_SEAT">Open seat (AIIMS etc.)</option><option value="DEEMED">Deemed</option></select>`}
          <select id="bandSel" style="width:auto"><option value="all">All chances</option><option value="safe">Safe</option><option value="likely">Likely</option><option value="reach">Reach</option><option value="unlikely">Unlikely</option></select>
        </div>
      </div>
      <details class="calc" style="margin-top:12px" id="howCalc"><summary>How we calculate each chance</summary><div class="calc-body" id="howBody"></div></details>
      <div class="table-scroll" style="margin-top:12px"><table class="prio-table" id="collegeTable"></table></div>
      <div style="margin-top:12px; display:flex; gap:10px; align-items:center"><button class="btn btn-ghost" id="more" type="button">Show more</button><span class="small muted" id="countNote"></span></div>
    </div>

    <div id="aiReport" class="card ai" style="margin-top:18px"></div>
  </div>`;

  $("#q").addEventListener("input", (e) => { state.filter.q = e.target.value.toLowerCase(); state.shown = PAGE; renderTable(); });
  $("#type").addEventListener("change", (e) => { state.filter.type = e.target.value; state.shown = PAGE; renderTable(); });
  $("#bandSel").addEventListener("change", (e) => { state.filter.band = e.target.value; state.shown = PAGE; renderTable(); });
  $$("#bandTiles .band-tile").forEach((b) => b.addEventListener("click", () => { $("#bandSel").value = b.dataset.band; state.filter.band = b.dataset.band; state.shown = PAGE; renderTable(); $("#collegeTable").scrollIntoView({ behavior: "smooth", block: "start" }); }));
  $("#more").addEventListener("click", () => { state.shown += PAGE; renderTable(); });
  renderHow();
  renderTable();
  $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
}

function myRank(x) {
  const p = state.profile;
  if (state.exam === "neet") return p.air;
  if (x.type === "IIT") return { mid: x.seat === "OPEN" ? p.advanced?.crl : p.advanced?.cat };
  if (x.seat === "OPEN") return p.crl;
  if (x.seat === state.prefs.category) return p.categoryRank;
  return { mid: Number(state.prefs.pwdRank) || null };
}

function explainRow(x) {
  const r = myRank(x)?.mid;
  if (!r) return "";
  const gap = Math.round((r / x.close - 1) * 100);
  const move = x.closePrev ? Math.round(Math.abs(x.close / x.closePrev - 1) * 100) : null;
  return `Your rank ≈ ${fmt(r)} vs closing rank ${fmt(x.close)} (${gap > 0 ? `${gap}% worse` : `${Math.abs(gap)}% better`})${move != null ? `; this cutoff moved ${move}% from last year` : ""} → chance ≈ ${Math.round(x.p * 100)}%`;
}

function renderHow() {
  const jee = state.exam === "jee";
  const ex = state.list.find((x) => x.band === "likely") || state.list.find((x) => x.band === "reach") || state.list[0];
  $("#howBody").innerHTML = `
    <p class="small" style="margin-top:0">Each chance compares <b>your rank</b> with the <b>closing rank</b> — the last rank that got that seat ${jee ? "in JoSAA" : "in MCC"}. The closer you are (or the better), the higher the chance.</p>
    <div class="calc-row"><span>1. Gap = your rank ÷ closing rank</span><b>under 1 = you're ahead</b></div>
    <div class="calc-row"><span>2. Uncertainty = how much this cutoff moved year to year${jee ? "" : " (Round-1 data: set at 15%)"}, plus the spread of your own rank estimate</span><b>6–35%</b></div>
    <div class="calc-row"><span>3. Chance = probability the cutoff ends up at or beyond your rank (normal curve on the log of the gap)</span><b>0–100%</b></div>
    <div class="calc-row total"><span>Bands</span><b>Safe 85%+ · Likely 55–85% · Reach 20–55% · Unlikely under 20%</b></div>
    ${ex ? `<p class="small" style="margin:10px 0 0"><b>Example from your list:</b> ${esc(ex.inst)} — ${esc(ex.program || ex.course)}. ${esc(explainRow(ex))}.</p>` : ""}
    <p class="tiny muted" style="margin:8px 0 0">Hover over (or long-press) any chance in the table to see its own calculation. Exactly at the closing rank = about 50%.</p>`;
}

function bandHint(b) {
  return { safe: "85%+ chance", likely: "55–85%", reach: "20–55%", unlikely: "under 20%" }[b];
}

function filtered() {
  const { band, type, q } = state.filter;
  const jee = state.exam === "jee";
  let l = state.list.filter((x) => (band === "all" ? x.band !== "unlikely" : x.band === band));
  if (type !== "all") l = l.filter((x) => (jee ? x.type === type : x.quota === type));
  if (q) l = l.filter((x) => `${x.inst} ${x.instFull} ${x.program || x.course} ${x.state}`.toLowerCase().includes(q));
  // Within the default view, show best colleges first inside each band.
  return l.sort((a, b) => bandOrder(a.band) - bandOrder(b.band) || a.close - b.close);
}
const bandOrder = (b) => ({ reach: 0, likely: 1, safe: 2, unlikely: 3 }[b]);

function renderTable() {
  const jee = state.exam === "jee";
  const l = filtered();
  const rows = l.slice(0, state.shown);
  $("#collegeTable").innerHTML = `
    <thead><tr><th>Chance</th><th>${jee ? "Institute" : "College"}</th><th>${jee ? "Branch" : "Course"}</th><th>Quota / seat</th><th>Closing rank</th>${jee ? "<th>Prev. year</th>" : "<th>Seats (R1)</th>"}</tr></thead>
    <tbody>${rows
      .map((x) => `<tr>
        <td title="${esc(explainRow(x))}"><span class="pill ${bandPill(x.band)}">${E.BAND_LABEL[x.band]}</span><div class="tiny" style="margin-top:4px"><b>≈${Math.round(x.p * 100)}%</b></div><div class="chance-bar"><i style="width:${Math.round(x.p * 100)}%"></i></div></td>
        <td><b>${esc(x.inst)}</b><div class="tiny muted">${esc(x.type || "")}${x.type ? " · " : ""}${esc(x.state || "")}</div></td>
        <td>${esc(x.program || x.course)}${x.degree && x.degree !== "BTECH" ? ` <span class="tiny muted">${esc(x.degree)}</span>` : ""}</td>
        <td class="small">${esc(QUOTA_LABEL[x.quota] || x.quota)} · ${esc(x.seat)}${x.gender === "F" ? " · female-only" : ""}</td>
        <td class="num"><b>${fmt(x.close)}</b>${jee ? `<div class="tiny muted">${x.closeYear}</div>` : ""}</td>
        ${jee ? `<td class="num">${fmt(x.closePrev)}${x.trend != null ? ` <span class="tiny" style="color:${x.trend < 0 ? "var(--red)" : "var(--green)"}">${x.trend < 0 ? "▼" : "▲"}${Math.abs(Math.round(x.trend * 100))}%</span>` : ""}</td>` : `<td class="num">${fmt(x.allotted)}</td>`}
      </tr>`)
      .join("") || `<tr><td colspan="6" class="muted">No colleges match these filters.</td></tr>`}</tbody>`;
  $("#more").hidden = l.length <= state.shown;
  $("#countNote").textContent = `Showing ${Math.min(state.shown, l.length)} of ${l.length}`;
}
const bandPill = (b) => ({ safe: "live", likely: "info", reach: "medium", unlikely: "low" }[b]);

/* ---------------- AI report ---------------- */
function pickOptions() {
  const by = (b) => state.list.filter((x) => x.band === b);
  const safe = by("safe").sort((a, b) => a.close - b.close).slice(0, 12);
  const likely = by("likely").slice(0, 14);
  const reach = by("reach").sort((a, b) => b.p - a.p).slice(0, 14);
  return [...reach, ...likely, ...safe].map((x) => ({
    band: x.band, p: +x.p.toFixed(2), inst: x.inst, state: x.state, type: x.type, program: x.program, course: x.course, quota: QUOTA_LABEL[x.quota] || x.quota,
    seat: x.seat, gender: x.gender, close: x.close, closePrev: x.closePrev, closeYear: x.closeYear,
  }));
}

async function requestReport() {
  const box = $("#aiReport");
  box.innerHTML = `<div class="ai-tag">✦ AI counsellor is reading your list</div><p class="muted small" style="margin-top:8px">Writing your choice-filling strategy from ${fmt(state.list.length)} options…</p><div class="skeleton"><i></i><i></i><i></i><i></i><i></i><i></i></div>`;
  const p = state.profile;
  const profile = state.exam === "jee"
    ? { totalMarks: p.total, section: p.section, percentile: p.percentile, crlRank: p.crl, category: p.category, categoryRank: p.categoryRank, qualifiesForAdvanced: p.qualifiesForAdvanced, advancedRank: p.advanced }
    : { totalMarks: p.total, section: p.section, air: p.air, category: p.category, pwd: p.pwd };
  try {
    const res = await fetch("/api/india/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ exam: state.exam, profile, prefs: state.prefs, counts: counts(state.list), options: pickOptions(), whatIf: state.whatIf }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "The AI report couldn't be generated.");
    renderReport(data.report);
  } catch (e) {
    box.innerHTML = `<div class="ai-tag">✦ AI counsellor</div><div class="notice" style="margin-top:12px">${esc(e.message)}</div><button class="btn btn-ghost" style="margin-top:12px" id="retryAi" type="button">Try again</button>`;
    $("#retryAi")?.addEventListener("click", requestReport);
  }
}

function renderReport(r) {
  const roleColor = { dream: "var(--saffron)", target: "var(--accent)", safety: "var(--green)" };
  $("#aiReport").innerHTML = `
  <div class="reveal">
    <div class="ai-tag">✦ In-depth counselling report</div>
    <p class="headline">${esc(r.headline)}</p>
    ${r.standing.split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join("")}
    <div class="grid grid-3" style="margin-top:8px">
      ${["safe", "likely", "reach"].map((b) => r.bands[b] ? `<div class="week"><h4>${E.BAND_LABEL[b]}</h4><div class="small">${esc(r.bands[b])}</div></div>` : "").join("")}
    </div>
    ${r.topPicks.length ? `<h3>Picks for your choice list</h3>${r.topPicks.map((t) => `<div class="prio-card" style="border-left-color:${roleColor[t.role] || "var(--saffron)"}"><h4>${esc(t.name)} <span class="tiny muted" style="text-transform:uppercase; letter-spacing:.06em">${esc(t.role)}</span></h4><div class="small">${esc(t.why)}</div></div>`).join("")}` : ""}
    ${r.strategy.length ? `<h3>Choice-filling strategy</h3><ol>${r.strategy.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
    ${r.tradeoffs ? `<h3>Trade-offs to think about</h3><p>${esc(r.tradeoffs)}</p>` : ""}
    ${r.rounds ? `<h3>How the rounds may go</h3><p>${esc(r.rounds)}</p>` : ""}
    ${r.improve ? `<h3>How to improve your position</h3><p>${esc(r.improve)}</p>` : ""}
    <div class="grid grid-2">
      ${r.warnings.length ? `<div><h3>Avoid these mistakes</h3><ul>${r.warnings.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${r.nextSteps.length ? `<div><h3>Next steps</h3><ul>${r.nextSteps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    </div>
    <p class="tiny muted" style="margin-top:14px">Written by AI from the list above. Ranks, cutoffs and chances come from official data and formulas, not from the AI. Always confirm on josaa.nic.in / mcc.nic.in before filling choices.</p>
  </div>`;
}
