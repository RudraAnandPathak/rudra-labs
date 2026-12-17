import { json, bad, readJson, softLimit } from "../../_lib/http.js";
import { geminiJson } from "../../_lib/gemini.js";
import { track } from "../../_lib/track.js";

// POST /api/abroad/report  { student, list: [{ n, admit, sat25, sat75, band, reasons, nbi, ctl, st }] }
const SYSTEM = `You are an experienced US college counsellor who specialises in international applicants from India.
You receive a student's profile and a college list whose Reach/Target/Likely bands were ALREADY decided by transparent rules on published Common Data Set numbers.
Rules:
- Do not change bands, admit rates or SAT ranges, and do not add colleges that are not in the list.
- Be honest: colleges admitting under 15% are reaches for everyone; say what actually differentiates applicants there (academics as a threshold, then essays, recommendations, impact of activities).
- International-specific advice: need-blind vs need-aware for internationals, CSS Profile, testing, Indian board marks and predicted grades, counsellor letter, school profile.
- Early Decision is binding — explain the trade-off honestly, including aid.
- Clear, direct English. No fluff, no guarantees.
- Return ONLY valid JSON in the requested shape.`;

const clip = (x, n) => (typeof x === "string" ? x.slice(0, n) : "");

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await readJson(request, 40000);
  } catch (e) {
    return bad(e.message);
  }
  const st = body.student || {};
  const student = {
    sat: Number(st.sat) || null,
    grades: Number(st.grades) || null,
    board: clip(st.board, 40),
    major: clip(st.major, 80),
    activities: clip(st.activities, 900),
    needAid: !!st.needAid,
    edChoice: clip(st.edChoice, 120),
    year: clip(st.year, 10),
  };
  const list = (Array.isArray(body.list) ? body.list : []).slice(0, 30).map((c) => ({
    n: clip(c.n, 120), admit: Number(c.admit) || null, sat25: Number(c.sat25) || null, sat75: Number(c.sat75) || null,
    band: clip(c.band, 10), ctl: clip(c.ctl, 20), st: clip(c.st, 4), nbi: !!c.nbi,
  }));
  if (!list.length) return bad("Add at least one college to your list.");
  if (!(await softLimit(request, "abroad", 10, 3600))) return bad("You've generated many reports this hour — try again shortly.", 429);

  const prompt = `Student (international applicant from India): ${JSON.stringify(student)}
College list (band decided by rules):
${list.map((c) => `${c.band.toUpperCase()} | ${c.n} (${c.ctl}, ${c.st}) | admits ${c.admit}% | SAT mid-50% ${c.sat25 ? `${c.sat25}-${c.sat75}` : "n/a"}${c.nbi ? " | need-blind for internationals" : ""}`).join("\n")}

Return JSON with exactly this shape:
{
  "headline": "one-sentence honest verdict on the list",
  "balance": "1 paragraph: is the list balanced (reach/target/likely)? what's missing?",
  "profile": "1-2 paragraphs: strengths and gaps of this profile for these colleges, honestly",
  "edStrategy": "1 paragraph: Early Decision / Early Action strategy for this list, including the aid trade-off",
  "perCollege": [ { "name": "exact name from the list", "note": "1-2 sentences specific to this student and college" } ],
  "improve": ["4-6 concrete things to do in the time left, in priority order"],
  "aid": "1 paragraph: financial-aid reality for this list as an international student",
  "essays": "1 paragraph: what the essays must prove for this profile",
  "warnings": ["2-4 mistakes to avoid"]
}
Give perCollege notes for up to 10 colleges, reaches first.`;

  const ai = await geminiJson(env, { system: SYSTEM, prompt, temperature: 0.4, maxOutputTokens: 8192 });
  if (!ai.ok) {
    console.error("gemini abroad failed:", ai.error);
    return json({ ok: false, error: "The AI counsellor is busy right now — your list and bands are ready. Try again in a minute." }, 503);
  }
  const d = ai.data;
  const l = (x, n, m = 400) => (Array.isArray(x) ? x.slice(0, n).map((v) => clip(v, m)).filter(Boolean) : []);
  track(env, request, "abroad_report", "abroad", String(list.length));
  return json({
    ok: true,
    report: {
      headline: clip(d.headline, 300),
      balance: clip(d.balance, 1200),
      profile: clip(d.profile, 2000),
      edStrategy: clip(d.edStrategy, 1200),
      perCollege: (Array.isArray(d.perCollege) ? d.perCollege.slice(0, 12) : []).map((p) => ({ name: clip(p.name, 120), note: clip(p.note, 500) })),
      improve: l(d.improve, 6),
      aid: clip(d.aid, 1200),
      essays: clip(d.essays, 1200),
      warnings: l(d.warnings, 4),
    },
  });
}
