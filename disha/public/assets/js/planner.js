// Disha · Boards planner engine
// Pure functions, shared by the browser and the server (functions import this file),
// so the numbers a student sees and the numbers Gemini explains are always the same.

export const LEVELS = [
  { id: 0, label: "Not started", score: 0.15 },
  { id: 1, label: "Weak", score: 0.4 },
  { id: 2, label: "Okay", score: 0.65 },
  { id: 3, label: "Strong", score: 0.88 },
];

// The share of a chapter's marks a well-prepared student usually secures.
export const CEILING = 0.9;
// Share of total time held back for practice papers and revision.
export const REVISION_SHARE = 0.25;

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * Flattens a subject into chapters, each with an estimated share of marks.
 * CBSE fixes marks per unit; within a unit we split marks evenly and label it an estimate.
 */
export function chapterList(subject) {
  const out = [];
  for (const unit of subject.units) {
    const n = unit.chapters.length;
    for (const ch of unit.chapters) {
      out.push({
        name: ch.name,
        unit: unit.name,
        unitMarks: unit.marks,
        marks: round1(unit.marks / n),
        estimated: n > 1,
        topics: ch.topics || [],
      });
    }
  }
  return out;
}

/** Ranks chapters by marks alone (used for the blueprint view). */
export function blueprint(subject) {
  const chapters = chapterList(subject).sort((a, b) => b.marks - a.marks);
  const total = subject.theory;
  const top = chapters.slice(0, Math.max(3, Math.ceil(chapters.length / 3)));
  const topMarks = top.reduce((s, c) => s + c.marks, 0);
  const tier = (m) => (m >= total * 0.09 ? "high" : m >= total * 0.06 ? "medium" : "low");
  return {
    total,
    chapters: chapters.map((c) => ({ ...c, tier: tier(c.marks) })),
    topShare: Math.round((topMarks / total) * 100),
    topCount: top.length,
    pattern: subject.pattern,
    patternTotal: subject.pattern.reduce((s, p) => s + p.count * p.marks, 0),
    questionCount: subject.pattern.reduce((s, p) => s + p.count, 0),
  };
}

/**
 * Builds a deterministic study plan.
 * @param {object} subject  subject JSON
 * @param {object} ratings  { [chapterName]: 0..3 } (missing = 1, "weak")
 * @param {number} daysLeft days until the exam
 * @param {number} hoursPerDay hours per day for THIS subject
 * @param {number} [target] target theory marks (optional)
 */
export function buildPlan(subject, ratings, daysLeft, hoursPerDay, target) {
  daysLeft = clamp(Math.round(Number(daysLeft) || 0), 1, 365);
  hoursPerDay = clamp(Number(hoursPerDay) || 0, 0.25, 12);
  const total = subject.theory;
  const hpm = subject.hoursPerMark || 0.75;

  const chapters = chapterList(subject).map((c) => {
    const level = clamp(Number(ratings?.[c.name] ?? 1), 0, 3);
    const s = LEVELS[level].score;
    const recoverable = Math.max(0, c.marks * (CEILING - s));
    // Hours to take this chapter from its level to "strong"; a strong chapter still needs a light revision.
    const hoursNeeded = Math.max(0.5, c.marks * hpm * (1 - level / 3) * 1.2);
    return {
      ...c,
      level,
      levelLabel: LEVELS[level].label,
      current: c.marks * s,
      recoverable: round1(recoverable),
      hoursNeeded: round1(hoursNeeded),
      efficiency: recoverable / hoursNeeded,
    };
  });

  const totalHours = daysLeft * hoursPerDay;
  const revisionHours = round1(totalHours * REVISION_SHARE);
  let learnHours = totalHours - revisionHours;

  // Greedy: most marks per hour first.
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const ranked = [...chapters].sort((a, b) => r3(b.efficiency) - r3(a.efficiency) || b.marks - a.marks || a.level - b.level);
  ranked.forEach((c, i) => {
    c.rank = i + 1;
    const give = Math.min(c.hoursNeeded, Math.max(0, learnHours));
    learnHours -= give;
    c.allocated = round1(give);
    c.coverage = c.hoursNeeded ? give / c.hoursNeeded : 1;
    const s = LEVELS[c.level].score;
    c.projected = c.marks * (s + c.coverage * (CEILING - s));
    c.priority = c.rank <= Math.ceil(ranked.length / 3) ? "high" : c.rank <= Math.ceil((2 * ranked.length) / 3) ? "medium" : "low";
  });

  const sum = (k) => chapters.reduce((s, c) => s + c[k], 0);
  const current = sum("current");
  const projected = sum("projected");
  const band = Math.max(3, Math.round(total * 0.06));
  const neededAll = round1(sum("hoursNeeded"));
  const uncovered = ranked.filter((c) => c.coverage < 0.999);

  const result = {
    subject: { id: subject.id, name: subject.name, class: subject.class, theory: total },
    daysLeft,
    hoursPerDay,
    totalHours: round1(totalHours),
    revisionHours,
    hoursNeededAll: neededAll,
    timeIsEnough: totalHours - revisionHours >= neededAll,
    currentEstimate: { mid: Math.round(current), low: Math.max(0, Math.round(current - band)), high: Math.min(total, Math.round(current + band)) },
    projectedEstimate: { mid: Math.round(projected), low: Math.max(0, Math.round(projected - band)), high: Math.min(total, Math.round(projected + band)) },
    chapters: ranked.map(({ efficiency, current: _c, projected: _p, ...rest }) => ({ ...rest, coverage: Math.round(rest.coverage * 100) })),
    uncovered: uncovered.map((c) => c.name),
    schedule: buildSchedule(ranked, daysLeft, hoursPerDay),
  };

  if (target != null && target !== "" && !Number.isNaN(Number(target))) {
    const t = clamp(Number(target), 0, total);
    result.target = {
      marks: t,
      reachable: projected + band >= t,
      gap: Math.max(0, Math.round(t - projected)),
    };
  }
  return result;
}

/** Splits the plan into phases and weeks. */
export function buildSchedule(ranked, daysLeft, hoursPerDay) {
  const learnDays = Math.max(1, Math.round(daysLeft * (1 - REVISION_SHARE)));
  const practiceDays = Math.max(0, Math.round(daysLeft * 0.15));
  const revisionDays = Math.max(0, daysLeft - learnDays - practiceDays);

  // Lay chapters on learning days in priority order.
  // Spread chapters across the whole learning phase when there is spare time,
  // instead of finishing everything in the first weeks.
  const totalAlloc = ranked.reduce((s, c) => s + c.allocated, 0);
  const pace = Math.min(hoursPerDay, Math.max(0.5, totalAlloc / learnDays));
  const days = [];
  let day = 1;
  let left = pace;
  for (const c of ranked) {
    let need = c.allocated;
    while (need > 0.01 && day <= learnDays) {
      const take = Math.min(need, left);
      const d = (days[day - 1] ||= { day, items: [] });
      const last = d.items[d.items.length - 1];
      if (last && last.chapter === c.name) last.hours = round1(last.hours + take);
      else d.items.push({ chapter: c.name, hours: round1(take) });
      need -= take;
      left -= take;
      if (left <= 0.01) { day++; left = pace; }
    }
  }

  const weeks = [];
  for (let w = 0; w * 7 < learnDays; w++) {
    const from = w * 7 + 1;
    const to = Math.min(learnDays, from + 6);
    const chapters = [];
    for (let d = from; d <= to; d++) for (const it of days[d - 1]?.items || []) if (!chapters.includes(it.chapter)) chapters.push(it.chapter);
    weeks.push({ week: w + 1, fromDay: from, toDay: to, chapters });
  }

  return {
    phases: [
      { name: "Learn & fix", days: learnDays, from: 1, to: learnDays, what: "Close gaps in the highest-priority chapters first (most marks gained per hour)." },
      { name: "Practise", days: practiceDays, from: learnDays + 1, to: learnDays + practiceDays, what: "Previous-year and CBSE sample papers, section by section. Time each section." },
      { name: "Revise & mock", days: revisionDays, from: learnDays + practiceDays + 1, to: daysLeft, what: "Full timed mock papers, formula and diagram sheets, error-log review." },
    ].filter((p) => p.days > 0),
    weeks,
    learnPace: round1(pace),
    spareHoursPerDay: round1(Math.max(0, hoursPerDay - pace)),
    days: days.slice(0, 120),
  };
}
