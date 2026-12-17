import { json, bad, readJson, softLimit } from "../../_lib/http.js";
import { geminiJson } from "../../_lib/gemini.js";
import { track } from "../../_lib/track.js";

// POST /api/india/report
// { exam: "jee"|"neet", profile, prefs, counts, options: [...], whatIf: [...] }
// The browser computes ranks and chances from official data files; this endpoint only explains them.

const SYSTEM_JEE = `You are a senior JEE counsellor who has guided thousands of students through JoSAA and CSAB counselling.
You receive a student's estimated ranks and a list of IIT/NIT/IIIT/GFTI options with chances that were ALREADY calculated from official JoSAA closing ranks.
Rules:
- Never change or invent ranks, cutoffs or chances. Quote the numbers given. Do not add colleges that are not in the list.
- Explain in depth and specifically: why each band looks the way it does, branch-vs-college trade-offs, home-state quota, how JoSAA rounds and CSAB special rounds behave (closing ranks usually rise in later rounds), freeze/float/slide.
- Be honest about uncertainty: estimates come from percentile, cutoffs move every year.
- Clear, direct English for an Indian student and parents. No fluff.
- Return ONLY valid JSON in the requested shape.`;

const SYSTEM_NEET = `You are a senior NEET-UG counsellor who knows MCC All-India counselling and state counselling well.
You receive a student's estimated All India Rank and a list of MBBS/BDS options with chances ALREADY calculated from MCC's official seat-allotment list (Round 1 closing ranks).
Rules:
- Never change or invent ranks, cutoffs or chances. Do not add colleges that are not in the list.
- Remember: the data is Round 1 only; later rounds and the stray-vacancy round usually close at higher ranks, so some "reach" options can open later. 85% of government seats go through STATE counselling, which this list does not cover — always tell the student to also register for their state.
- Explain deemed-university fees and bond/service rules only in general terms; tell them to check each college's official fee.
- Clear, direct English for an Indian student and parents. No fluff.
- Return ONLY valid JSON in the requested shape.`;

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await readJson(request, 60000);
  } catch (e) {
    return bad(e.message);
  }
  const exam = body.exam === "neet" ? "neet" : body.exam === "jee" ? "jee" : null;
  if (!exam) return bad("Unknown exam.");
  if (!(await softLimit(request, "india", 12, 3600))) {
    return bad("You've generated many reports this hour. Your college list is complete; the AI report will be available again shortly.", 429);
  }

  const profile = clean(body.profile, 2);
  const prefs = clean(body.prefs, 1);
  const counts = clean(body.counts, 1);
  const options = (Array.isArray(body.options) ? body.options : []).slice(0, 40).map((o) => clean(o, 1));
  const whatIf = (Array.isArray(body.whatIf) ? body.whatIf : []).slice(0, 6).map((o) => clean(o, 1));

  const optionText = options
    .map((o) =>
      exam === "jee"
        ? `${o.band} (${Math.round((o.p || 0) * 100)}%) | ${o.inst} | ${o.program} | ${o.quota} ${o.seat}${o.gender === "F" ? " female-only" : ""} | closing ${o.close} (${o.closeYear})${o.closePrev ? `, prev year ${o.closePrev}` : ""}`
        : `${o.band} (${Math.round((o.p || 0) * 100)}%) | ${o.inst} (${o.state}) | ${o.course} | ${o.quota} ${o.seat} | R1 closing AIR ${o.close}`
    )
    .join("\n");

  const shape = `{
  "headline": "one-sentence verdict",
  "standing": "1-2 paragraphs: what the rank means, how competitive it is, the key uncertainty",
  "bands": { "safe": "what the safe options have in common and how to use them", "likely": "...", "reach": "..." },
  "strategy": ["6-8 concrete choice-filling steps in order"],
  "topPicks": [ { "name": "institute + course/branch exactly as in the list", "why": "1-2 sentences", "role": "dream | target | safety" } ],
  "tradeoffs": "1 paragraph: ${exam === "jee" ? "branch vs college, new IITs vs top NITs, home-state quota" : "AIQ vs state quota, government vs deemed, BDS as a backup"}",
  "rounds": "1 paragraph: how the counselling rounds will likely play out for this rank",
  "improve": "1 paragraph: if the student can attempt again or is still preparing, what the what-if numbers say and which section to fix first${profile.section ? " (use the section marks)" : ""}",
  "warnings": ["2-4 mistakes to avoid"],
  "nextSteps": ["3-5 dated or ordered actions"]
}`;

  const prompt = `${exam === "jee" ? "JEE (JoSAA)" : "NEET-UG (MCC)"} student profile:
${JSON.stringify(profile)}
Preferences: ${JSON.stringify(prefs)}
Option counts by band: ${JSON.stringify(counts)}
What-if (rank improves by factor → number of safe/likely options): ${JSON.stringify(whatIf)}

Options (best chances first; max 40 shown):
${optionText || "none"}

Return JSON with exactly this shape:
${shape}
Give 6-10 topPicks mixing dream, target and safety, chosen ONLY from the options above.`;

  track(env, request, exam === "jee" ? "india_jee_report" : "india_neet_report", "india", exam);
  const ai = await geminiJson(env, { system: exam === "jee" ? SYSTEM_JEE : SYSTEM_NEET, prompt, temperature: 0.4, maxOutputTokens: 8192 });
  if (!ai.ok) {
    console.error("gemini india failed:", ai.error);
    track(env, request, "ai_india_fail", "india", exam);
    return json({ ok: false, error: "The AI counsellor is busy right now — your full college list is ready. Try the report again in a minute." }, 503);
  }
  track(env, request, "ai_india_ok", "india", exam);
  return json({ ok: true, report: sanitize(ai.data) });
}

// Keeps only plain numbers, booleans and short strings, to a limited depth.
function clean(v, depth) {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return v.slice(0, 160);
  if (depth <= 0) return null;
  if (Array.isArray(v)) return v.slice(0, 10).map((x) => clean(x, depth - 1));
  if (typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v).slice(0, 30)) o[String(k).slice(0, 40)] = clean(x, depth - 1);
    return o;
  }
  return null;
}

const str = (x, n = 1500) => (typeof x === "string" ? x.slice(0, n) : "");
const list = (x, n, m = 400) => (Array.isArray(x) ? x.slice(0, n).map((v) => str(v, m)).filter(Boolean) : []);

function sanitize(d) {
  const b = d.bands || {};
  return {
    headline: str(d.headline, 300),
    standing: str(d.standing, 2000),
    bands: { safe: str(b.safe, 700), likely: str(b.likely, 700), reach: str(b.reach, 700) },
    strategy: list(d.strategy, 10),
    topPicks: (Array.isArray(d.topPicks) ? d.topPicks.slice(0, 12) : []).map((p) => ({ name: str(p.name, 200), why: str(p.why, 400), role: str(p.role, 20) })),
    tradeoffs: str(d.tradeoffs, 1500),
    rounds: str(d.rounds, 1500),
    improve: str(d.improve, 1500),
    warnings: list(d.warnings, 6),
    nextSteps: list(d.nextSteps, 6),
  };
}
