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
 * Transparent band rules (standard counselling practice):
 *  - Admit rate under 15%: Reach for every applicant, whatever their scores.
 *  - Otherwise the band moves with where the SAT sits in the middle 50% and with grades.
 * Returns { band, reasons[] } — never a fake percentage.
 */
export function usBand(student, c) {
  const reasons = [];
  const pos = satPosition(student.sat, c);
  const strongGrades = Number(student.grades) >= 90;
  const weakGrades = Number(student.grades) > 0 && Number(student.grades) < 80;
  const rate = c.admit;
  let band;

  if (rate < 15) {
    band = "reach";
    reasons.push(`Admits ${rate}% — a reach for every applicant, however strong`);
  } else if (rate < 30) {
    band = pos === "above" && !weakGrades ? "target" : "reach";
    reasons.push(`Admits ${rate}% — highly selective`);
  } else if (rate < 60) {
    band = pos === "below" || weakGrades ? "reach" : pos === "above" && strongGrades ? "likely" : "target";
    reasons.push(`Admits ${rate}%`);
  } else {
    band = pos === "below" && weakGrades ? "target" : "likely";
    reasons.push(`Admits ${rate}% — most applicants get in`);
  }

  if (pos === "above") reasons.push(`Your SAT ${student.sat} is at or above their 75th percentile (${c.sat75})`);
  else if (pos === "in") reasons.push(`Your SAT ${student.sat} is inside their middle 50% (${c.sat25}–${c.sat75})`);
  else if (pos === "below") reasons.push(`Your SAT ${student.sat} is below their 25th percentile (${c.sat25})`);
  else if (c.sat25) reasons.push(`Middle-50% SAT ${c.sat25}–${c.sat75}; no SAT entered`);
  else reasons.push("This college doesn't publish an SAT range");

  if (weakGrades) reasons.push("Grades under 80% weaken the application at selective colleges");
  if (student.needAid && rate < 30) {
    reasons.push(c.nbi ? "Need-blind for international students — asking for aid doesn't hurt" : "Likely need-aware for internationals — asking for aid can lower your chances; check their policy");
  }
  return { band, reasons };
}

export const US_BAND_LABEL = { reach: "Reach", target: "Target", likely: "Likely" };

export function usList(student, colleges) {
  return colleges.map((c) => ({ ...c, ...usBand(student, c), pos: satPosition(student.sat, c) }));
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
