// Disha · Abroad engine: US admission bands, essay statistics and cliché checks.
// Pure functions shared by the browser and the server.

/* ---------------- Admission bands ---------------- */

/**
 * Where a SAT score sits against a college's middle 50%.
 * returns "above" (≥75th), "in" (25th–75th), "below" (<25th) or null when unknown.
 */
export function satPosition(sat, c) {
  if (!sat || !c.sat25 || !c.sat75) return null;
  if (sat >= c.sat75) return "above";
  if (sat >= c.sat25) return "in";
  return "below";
}

/**
 * Activity tiers (rated by the AI on a fixed scale, see /api/abroad/activities):
 *  1 = international / national distinction or real-world impact at scale
 *  2 = strong state/regional recognition, or sustained independent work with clear results
 *  3 = solid school-level leadership and commitment
 *  4 = participation only
 */
export const TIER_LABEL = { 1: "Exceptional", 2: "Strong", 3: "Solid", 4: "Limited" };

/**
 * Estimated chance (a transparent model, every factor shown to the student).
 * The profile multiplies the college's ODDS of admission (odds = p / (1 − p)), the standard way to
 * adjust a base rate — it keeps estimates sensible at both very selective and less selective colleges:
 *   odds = college odds × academic factor × activities factor × aid factor;  estimate = odds / (1 + odds), capped at 85%
 *   academic:   SAT ≥ 75th and grades ≥ 90% → ×2.0 · SAT ≥ 75th → ×1.6 · SAT in middle 50% → ×1.0
 *               SAT below 25th → ×0.4 · no SAT / not published → ×0.9 · grades under 80% → ×0.6 extra
 *   activities: Exceptional ×2.0 · Strong ×1.5 · Solid ×1.0 · Limited ×0.7 · not rated ×1.0
 *   aid:        needs aid at a need-aware private college admitting under 30% → ×0.75
 * The range shown uses the profile multiplier × 0.6 to × 1.6, because admissions are holistic.
 * Multipliers are judgement-based (how readers typically weigh profiles), not college data.
 */
export const AC_FACTORS = { topBoth: 2.0, top: 1.6, mid: 1.0, low: 0.4, unknown: 0.9, weakGrades: 0.6 };
export const EC_FACTORS = { 1: 2.0, 2: 1.5, 3: 1.0, 4: 0.7 };
export const AID_FACTOR = 0.75;

export function estimateChance(student, c) {
  const pos = satPosition(student.sat, c);
  const grades = Number(student.grades) || 0;
  const strongGrades = grades >= 90;
  const weakGrades = grades > 0 && grades < 80;
  const tier = Number(student.ecTier) || null;
  const factors = [{ label: `${c.n.split(/[-,]/)[0]} admits`, value: `${c.admit}%`, kind: "base" }];
  let x = 1;
  let ac;
  if (pos === "above" && strongGrades) { ac = AC_FACTORS.topBoth; factors.push({ label: `SAT at/above their 75th (${c.sat75}) and grades ≥ 90%`, value: `×${ac}` }); }
  else if (pos === "above") { ac = AC_FACTORS.top; factors.push({ label: `SAT at/above their 75th percentile (${c.sat75})`, value: `×${ac}` }); }
  else if (pos === "in") { ac = AC_FACTORS.mid; factors.push({ label: `SAT inside their middle 50% (${c.sat25}–${c.sat75})`, value: `×${ac}` }); }
  else if (pos === "below") { ac = AC_FACTORS.low; factors.push({ label: `SAT below their 25th percentile (${c.sat25})`, value: `×${ac}` }); }
  else { ac = AC_FACTORS.unknown; factors.push({ label: c.sat25 ? "No SAT entered" : "College doesn't publish an SAT range", value: `×${ac}` }); }
  x *= ac;
  if (weakGrades) { x *= AC_FACTORS.weakGrades; factors.push({ label: "Grades under 80%", value: `×${AC_FACTORS.weakGrades}` }); }
  if (tier) { x *= EC_FACTORS[tier]; factors.push({ label: `Activities rated ${TIER_LABEL[tier]}`, value: `×${EC_FACTORS[tier]}` }); }
  if (student.needAid && c.ctl !== "public" && !c.nbi && c.admit < 30) { x *= AID_FACTOR; factors.push({ label: "Need-aware for internationals and you need aid", value: `×${AID_FACTOR}` }); }
  const base = Math.min(0.97, Math.max(0.001, c.admit / 100));
  const odds = base / (1 - base);
  const toPct = (m) => Math.min(85, (100 * odds * m) / (1 + odds * m));
  const round = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  return { pct: round(toPct(x)), low: round(toPct(x * 0.6)), high: round(Math.min(90, toPct(x * 1.6))), multiplier: Math.round(x * 100) / 100, factors, pos, tier };
}

/**
 * Bands follow the estimate:  Likely ≥ 50% · Target 20–50% · Reach under 20%.
 * Guardrail: a college admitting under 25% of applicants can be at most Target, never Likely.
 * Reaches are split into "competitive" (estimate ≥ 10%) and "long shot".
 * Public universities are flagged as an aid risk when the student needs aid.
 * Returns { band, sub, reasons[], aidRisk, est } — reasons explain the result in words.
 */
export function usBand(student, c) {
  const est = estimateChance(student, c);
  let band = est.pct >= 50 ? "likely" : est.pct >= 20 ? "target" : "reach";
  if (band === "likely" && c.admit < 25) band = "target";
  const sub = band === "reach" ? (est.pct >= 10 ? "competitive" : "long shot") : null;
  const reasons = [];
  reasons.push(`${c.admit}% of all applicants are admitted; your profile multiplies the odds by ${est.multiplier} → about ${est.pct}%`);
  if (est.pos === "above") reasons.push(`Your SAT ${student.sat} is at or above their 75th percentile (${c.sat75})`);
  else if (est.pos === "in") reasons.push(`Your SAT ${student.sat} is inside their middle 50% (${c.sat25}–${c.sat75})`);
  else if (est.pos === "below") reasons.push(`Your SAT ${student.sat} is below their 25th percentile (${c.sat25}) — the biggest thing holding this back`);
  else reasons.push(c.sat25 ? `Middle-50% SAT ${c.sat25}–${c.sat75}; add your SAT for a sharper estimate` : "This college doesn't publish an SAT range");
  if (est.tier) reasons.push(`Activities rated ${TIER_LABEL[est.tier]} (×${EC_FACTORS[est.tier]})`);
  if (band === "target" && c.admit < 25 && est.pct >= 50) reasons.push(`Capped at Target: colleges admitting under 25% are never a sure thing`);
  if (band === "reach" && sub === "competitive") reasons.push("A competitive reach — you're the kind of applicant they admit; essays and recommendations decide it");
  if (Number(student.grades) > 0 && Number(student.grades) < 80) reasons.push("Grades under 80% weaken the application at selective colleges");
  const aidRisk = !!student.needAid && c.ctl === "public";
  if (aidRisk) reasons.push("Public university — little or no need-based aid for international students, so even an admit may be unaffordable");
  else if (student.needAid && c.admit < 30) {
    reasons.push(c.nbi ? "Need-blind for international students — asking for aid doesn't hurt" : "Likely need-aware for internationals — asking for aid can lower your chances; check their policy");
  }
  return { band, sub, reasons, aidRisk, est };
}

/** What would move a college up: concrete, computed suggestions. */
export function nextLevers(student, c) {
  const out = [];
  const est = estimateChance(student, c);
  if (c.sat75 && (!student.sat || student.sat < c.sat75)) {
    const e2 = estimateChance({ ...student, sat: c.sat75, grades: Math.max(90, Number(student.grades) || 0) }, c);
    if (e2.pct > est.pct) out.push(`SAT ${c.sat75}+ with 90%+ grades → about ${e2.pct}%`);
  }
  const t = Number(student.ecTier) || 3;
  if (t > 1) {
    const e3 = estimateChance({ ...student, ecTier: t - 1 }, c);
    if (e3.pct > est.pct) out.push(`Activities one tier higher (${TIER_LABEL[t - 1]}) → about ${e3.pct}%`);
  }
  return out;
}

export const US_BAND_LABEL = { reach: "Reach", target: "Target", likely: "Likely" };

/** Display label: strong profiles at the most selective colleges get their own, positive label. */
export function bandLabel(c) {
  if (c.band === "reach" && c.sub === "competitive") return "Competitive reach";
  if (c.band === "reach" && c.sub === "long shot") return "Long shot";
  return US_BAND_LABEL[c.band];
}

export function usList(student, colleges) {
  return colleges.map((c) => ({ ...c, ...usBand(student, c), pos: satPosition(student.sat, c), levers: nextLevers(student, c) }));
}

/* ---------------- Essay statistics ---------------- */

export const CLICHES = [
  "ever since i was", "since i was a child", "since a young age", "from a young age", "since childhood",
  "webster", "dictionary defines", "according to the dictionary", "is defined as",
  "i have always been passionate", "i have always been fascinated", "i have always wanted", "my passion for",
  "in today's world", "in today's society", "in this day and age", "throughout history",
  "little did i know", "it was then that i realized", "that's when i realized", "this experience taught me",
  "changed my life", "made me who i am", "shaped who i am", "the person i am today",
  "as the saying goes", "once upon a time", "imagine a world", "have you ever wondered",
  "step out of my comfort zone", "comfort zone", "make a difference", "make the world a better place",
  "broaden my horizons", "think outside the box", "hard work pays off", "never give up", "follow my dreams",
  "a journey of self-discovery", "rollercoaster of emotions",
];

const WORD_RE = /[A-Za-z\u00C0-\u024F0-9']+(?:-[A-Za-z0-9']+)*/g;

export function essayStats(text, limit) {
  const clean = String(text || "").replace(/\r/g, "");
  const words = clean.match(WORD_RE) || [];
  const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z"“'‘(])/).map((s) => s.trim()).filter((s) => s.length > 1);
  const paragraphs = clean.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  const lower = clean.toLowerCase();
  const cliches = CLICHES.filter((c) => lower.includes(c));
  const iCount = words.filter((w) => w.toLowerCase() === "i").length;
  const longSentences = sentences.filter((s) => (s.match(WORD_RE) || []).length > 35).length;
  const freq = {};
  const STOP = new Set("the a an and or but of to in on at for with as is was were be been my me i it this that his her their our we you they from by not so very".split(" "));
  for (const w of words) {
    const k = w.toLowerCase();
    if (k.length > 3 && !STOP.has(k)) freq[k] = (freq[k] || 0) + 1;
  }
  const repeated = Object.entries(freq).filter(([, n]) => n >= Math.max(4, words.length / 120)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w, n]) => ({ word: w, n }));
  const lim = Number(limit) || null;
  return {
    words: words.length,
    limit: lim,
    overLimit: lim ? words.length > lim : false,
    underUsed: lim ? words.length < lim * 0.75 : false,
    sentences: sentences.length,
    avgSentence: sentences.length ? Math.round((words.length / sentences.length) * 10) / 10 : 0,
    longSentences,
    paragraphs: paragraphs.length,
    iShare: words.length ? Math.round((iCount / words.length) * 1000) / 10 : 0,
    cliches,
    repeated,
  };
}

/* ---------------- Rubric → overall score ---------------- */

export const RUBRIC = [
  { key: "insight", label: "Insight", weight: 25, desc: "Reflection that goes beyond what happened — what you understood, changed or still question." },
  { key: "specificity", label: "Specificity", weight: 20, desc: "Concrete details, names, numbers and moments only you could write." },
  { key: "voice", label: "Voice", weight: 20, desc: "Sounds like a real 17-year-old person, not a résumé or a thesaurus." },
  { key: "structure", label: "Structure", weight: 15, desc: "Clear arc, purposeful paragraphs, strong opening and ending." },
  { key: "promptFit", label: "Prompt fit", weight: 10, desc: "Actually answers the question asked (and for 'Why us', about this college)." },
  { key: "mechanics", label: "Mechanics", weight: 10, desc: "Grammar, spelling, word choice, length. Any noticeable error caps this at 4." },
];

/** Overall score out of 100 from 1–7 rubric scores: a fixed formula, not an AI guess. */
export function overallScore(scores) {
  let total = 0;
  for (const r of RUBRIC) {
    const s = Math.min(7, Math.max(1, Number(scores?.[r.key]) || 1));
    total += (r.weight * (s - 1)) / 6;
  }
  return Math.round(total);
}
