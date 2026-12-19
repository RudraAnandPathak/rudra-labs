import { esc, $ } from "./common.js";

const KEY = "disha_admin_key";
const getKey = () => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } };
const setKey = (v) => { try { sessionStorage.setItem(KEY, v); } catch {} };

const LABELS = {
  page_view: "Page views",
  new_visitor: "Visitors",
  subject_open: "Subjects opened",
  plan_generate: "Plans generated",
  ai_plan_ok: "AI reports written",
  likely_request: "Chapter predictions",
  college_predict: "College predictions",
  india_jee_predict: "JEE predictions",
  india_neet_predict: "NEET predictions",
  ai_india_ok: "AI counselling reports",
  abroad_chances: "US chance checks",
  essay_graded: "Essays graded",
  hook_tested: "Hook tests",
  abroad_report: "Abroad AI reports",
  activities_rated: "Activity ratings",
};

$("#loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  setKey($("#key").value.trim());
  load();
});
$("#refresh").addEventListener("click", load);
$("#range").addEventListener("change", load);
if (getKey()) load();

async function load() {
  const days = $("#range").value;
  try {
    const res = await fetch(`/api/admin/stats?days=${days}`, { headers: { authorization: `Bearer ${getKey()}` } });
    const data = await res.json();
    if (res.status === 401) throw new Error("Wrong admin key.");
    if (!data.ok) throw new Error(data.error || "Could not load stats.");
    $("#login").hidden = true;
    $("#dash").hidden = false;
    render(data);
  } catch (e) {
    $("#login").hidden = false;
    $("#dash").hidden = true;
    const p = $("#loginErr");
    p.hidden = false;
    p.textContent = e.message;
  }
}

function render(d) {
  const tot = Object.fromEntries(d.totals.map((r) => [r.event, r.n]));
  const today = Object.fromEntries(d.today.map((r) => [r.event, r.n]));
  const likely = (tot.ai_likely_ok || 0) + (tot.ai_likely_cached || 0);
  const tiles = [
    ["new_visitor", tot.new_visitor || 0, today.new_visitor || 0],
    ["page_view", tot.page_view || 0, today.page_view || 0],
    ["plan_generate", tot.plan_generate || 0, today.plan_generate || 0],
    ["likely_request", likely, (today.ai_likely_ok || 0) + (today.ai_likely_cached || 0)],
    ["college_predict", (tot.india_jee_predict || 0) + (tot.india_neet_predict || 0), (today.india_jee_predict || 0) + (today.india_neet_predict || 0)],
    ["ai_india_ok", tot.ai_india_ok || 0, today.ai_india_ok || 0],
    ["abroad_chances", tot.abroad_chances || 0, today.abroad_chances || 0],
    ["essay_graded", tot.essay_graded || 0, today.essay_graded || 0],
    ["hook_tested", tot.hook_tested || 0, today.hook_tested || 0],
  ];
  $("#tiles").innerHTML = tiles
    .map(([k, v, t]) => `<div class="card stat"><div class="k">${LABELS[k]}</div><div class="v">${v.toLocaleString("en-IN")}</div><div class="small muted">+${t.toLocaleString("en-IN")} in last 24h</div></div>`)
    .join("");
  $("#updated").textContent = `Last ${d.days} days · updated ${new Date(d.generatedAt).toLocaleString()}`;

  const list = (rows, key, label = (x) => x) =>
    rows.length ? rows.map((r) => `<div><span>${esc(label(r[key]))}</span><b>${r.n.toLocaleString("en-IN")}</b></div>`).join("") : '<span class="muted small">No data yet</span>';
  $("#events").innerHTML = list(d.totals, "event", (e) => LABELS[e] || e);
  $("#countries").innerHTML = list(d.countries, "country");
  $("#subjects").innerHTML = list(d.subjects.filter((r) => r.subject), "subject");

  // Line chart: page views and visitors per day.
  const byDay = {};
  for (const r of d.daily) {
    const day = String(r.day).slice(0, 10);
    byDay[day] ||= { page_view: 0, new_visitor: 0 };
    if (r.event in byDay[day]) byDay[day][r.event] += r.n;
  }
  const days = Object.keys(byDay).sort();
  if (!days.length) {
    $("#chart").innerHTML = '<p class="muted">No visits recorded yet.</p>';
    return;
  }
  const W = 900, H = 240, P = 34;
  const max = Math.max(1, ...days.map((x) => byDay[x].page_view));
  const x = (i) => P + (days.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (days.length - 1));
  const y = (v) => H - P - (v / max) * (H - 2 * P);
  const line = (k) => days.map((dd, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(byDay[dd][k]).toFixed(1)}`).join(" ");
  $("#chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Page views and visitors per day">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line-2)"/>
    <text x="${P}" y="${P - 10}" font-size="12" fill="var(--muted)">max ${max}</text>
    <path d="${line("page_view")}" fill="none" stroke="var(--saffron)" stroke-width="2.5"/>
    <path d="${line("new_visitor")}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="${P}" y="${H - 10}" font-size="12" fill="var(--muted)">${days[0]}</text>
    <text x="${W - P}" y="${H - 10}" font-size="12" fill="var(--muted)" text-anchor="end">${days[days.length - 1]}</text>
    <text x="${W - P}" y="${P - 10}" font-size="12" text-anchor="end"><tspan fill="var(--saffron)">● page views</tspan>  <tspan fill="var(--accent)">● visitors</tspan></text>
  </svg>`;
}
