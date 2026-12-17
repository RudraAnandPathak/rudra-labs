// Disha · India engine: JEE/NEET rank estimates and college chances.
// Pure functions. All inputs come from public/data/india/*.json (official JoSAA / MCC / NTA data).

const round = Math.round;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* ---------------- JEE Main ---------------- */

/** CRL rank from an NTA percentile: rank ≈ (100 − P)/100 × candidates appeared. */
export function crlFromPercentile(p, appeared) {
  p = clamp(Number(p), 0, 100);
  return Math.max(1, round(((100 - p) / 100) * appeared));
}

/** Percentile range for total marks out of 300, using published bands (linear inside a band). */
export function percentileFromMarks(marks, bands) {
  marks = clamp(Number(marks), 0, 300);
  for (const [lo, hi, pLo, pHi] of bands) {
    if (marks >= lo && marks <= hi) {
      const t = hi === lo ? 1 : (marks - lo) / (hi - lo);
      const mid = pLo + t * (pHi - pLo);
      // A band spans several shifts; keep half its width as uncertainty, at least ±0.15 percentile.
      const half = Math.max(0.15, (pHi - pLo) / 2);
      return { low: clamp(mid - half, 0, 100), mid, high: clamp(mid + half, 0, 100) };
    }
  }
  // Between bands (e.g. 269–270): nearest band edge.
  const sorted = [...bands].sort((a, b) => Math.abs(a[0] - marks) - Math.abs(b[0] - marks));
  const [, , pLo, pHi] = sorted[0];
  return { low: pLo, mid: (pLo + pHi) / 2, high: pHi };
}

/** Category rank estimate from a CRL rank (conservative, see ranks.json note). */
export function categoryRankFromCrl(crl, category, cats, appeared) {
  if (category === "OPEN") return crl;
  const c = cats[category];
  if (!c) return crl;
  const crlAtCutoff = ((100 - c.qualifyingPercentile) / 100) * appeared;
  const share = c.qualified / crlAtCutoff;
  return Math.max(1, round(crl * share));
}

/**
 * Builds the student's JEE rank picture.
 * input: { mode: "marks"|"percentile", physics, chemistry, maths, percentile, category, categoryRank?, advRank?, advCategoryRank? }
 */
export function jeeProfile(input, ranks) {
  const J = ranks.jeeMain;
  let pct;
  let total = null;
  if (input.mode === "marks") {
    total = (Number(input.physics) || 0) + (Number(input.chemistry) || 0) + (Number(input.maths) || 0);
    pct = percentileFromMarks(total, J.marksBands);
  } else {
    const p = clamp(Number(input.percentile) || 0, 0, 100);
    pct = { low: clamp(p - 0.02, 0, 100), mid: p, high: clamp(p + 0.02, 0, 100) };
  }
  const crl = {
    best: crlFromPercentile(pct.high, J.appeared),
    mid: crlFromPercentile(pct.mid, J.appeared),
    worst: crlFromPercentile(pct.low, J.appeared),
  };
  const cat = input.category || "OPEN";
  let catRank;
  if (input.categoryRank && cat !== "OPEN") {
    const r = Number(input.categoryRank);
    catRank = { best: r, mid: r, worst: r, given: true };
  } else {
    catRank = {
      best: categoryRankFromCrl(crl.best, cat, J.categories, J.appeared),
      mid: categoryRankFromCrl(crl.mid, cat, J.categories, J.appeared),
      worst: round(categoryRankFromCrl(crl.worst, cat, J.categories, J.appeared) * (cat === "OPEN" ? 1 : 1.1)),
      given: false,
    };
  }
  const qual = J.categories[cat]?.qualifyingPercentile ?? J.categories.OPEN.qualifyingPercentile;
  const adv = Number(input.advRank) > 0
    ? { crl: Number(input.advRank), cat: Number(input.advCategoryRank) > 0 ? Number(input.advCategoryRank) : null }
    : null;
  return {
    total,
    section: input.mode === "marks" ? { Physics: Number(input.physics) || 0, Chemistry: Number(input.chemistry) || 0, Maths: Number(input.maths) || 0 } : null,
    percentile: { low: +pct.low.toFixed(3), mid: +pct.mid.toFixed(3), high: +pct.high.toFixed(3) },
    crl,
    category: cat,
    categoryRank: catRank,
    qualifiesForAdvanced: pct.mid >= qual,
    qualifyingPercentile: qual,
    advanced: adv,
  };
}

/* ---------------- NEET ---------------- */

/** Log-space interpolation between (marks, rank) anchors. */
export function neetRankFromMarks(marks, anchors) {
  marks = clamp(Number(marks), -180, 720);
  const a = [...anchors].sort((x, y) => y[0] - x[0]);
  if (marks >= a[0][0]) return a[0][1];
  if (marks <= a[a.length - 1][0]) return a[a.length - 1][1];
  for (let i = 0; i < a.length - 1; i++) {
    const [m1, r1] = a[i];
    const [m2, r2] = a[i + 1];
    if (marks <= m1 && marks >= m2) {
      const t = (m1 - marks) / (m1 - m2 || 1);
      return round(Math.exp(Math.log(r1) + t * (Math.log(r2) - Math.log(r1))));
    }
  }
  return a[a.length - 1][1];
}

export function neetProfile(input, ranks) {
  const N = ranks.neet;
  let air;
  let total = null;
  if (input.mode === "marks") {
    total = (Number(input.physics) || 0) + (Number(input.chemistry) || 0) + (Number(input.biology) || 0);
    const mid = neetRankFromMarks(total, N.anchors);
    const spread = total >= 650 ? 0.06 : 0.1;
    air = { best: Math.max(1, round(mid * (1 - spread))), mid, worst: round(mid * (1 + spread)) };
  } else {
    const r = Math.max(1, Number(input.air) || 1);
    air = { best: r, mid: r, worst: r };
  }
  return {
    total,
    section: input.mode === "marks" ? { Physics: Number(input.physics) || 0, Chemistry: Number(input.chemistry) || 0, Biology: Number(input.biology) || 0 } : null,
    air,
    category: input.category || "Open",
    pwd: !!input.pwd,
    percentileApprox: +(100 * (1 - air.mid / N.appeared)).toFixed(2),
  };
}

/* ---------------- Chances ---------------- */

// Standard normal CDF (Abramowitz–Stegun 7.1.26).
function phi(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/**
 * Probability that a student with rank range {best, mid, worst} gets a seat that closed at `close`.
 * Uncertainty = year-to-year movement of the cutoff + uncertainty in the student's own rank.
 */
export function chance(rank, close, prevClose) {
  if (!close || !rank?.mid) return 0;
  const vol = prevClose ? clamp(Math.abs(Math.log(close / prevClose)), 0.06, 0.35) : 0.15;
  const own = Math.log(Math.max(rank.worst, 1) / Math.max(rank.best, 1)) / 4;
  const sigma = Math.sqrt(vol * vol + own * own);
  const x = Math.log(rank.mid / close);
  return 1 - phi(x / sigma);
}

export function band(p) {
  if (p >= 0.85) return "safe";
  if (p >= 0.55) return "likely";
  if (p >= 0.2) return "reach";
  return "unlikely";
}

export const BAND_LABEL = { safe: "Safe", likely: "Likely", reach: "Reach", unlikely: "Unlikely" };

const PWD_MAP = { OPEN: "OPEN-PwD", EWS: "EWS-PwD", "OBC-NCL": "OBC-NCL-PwD", SC: "SC-PwD", ST: "ST-PwD" };

/**
 * JEE college chances from JoSAA data.
 * prefs: { category, female, homeState, pwd, pwdRank }
 */
export function jeeChances(profile, prefs, josaa) {
  const { institutes, programs, rows, years } = josaa;
  const out = [];
  for (const r of rows) {
    const [pi, quota, seat, gender, open, close, closeR1, closePrev] = r;
    const ref = close ?? closePrev;
    if (!ref) continue;
    if (gender === "F" && !prefs.female) continue;
    const prog = programs[pi];
    const inst = institutes[prog[0]];
    // Quota eligibility: HS only in your home state; OS only outside it; AI everywhere.
    if (quota === "HS" && inst.state !== prefs.homeState) continue;
    if (quota === "OS" && inst.state === prefs.homeState) continue;
    if (["JK", "LA", "GO"].includes(quota)) continue;

    const isIIT = inst.type === "IIT";
    // Seat type eligibility and which rank to use.
    let rank;
    if (seat === "OPEN") {
      rank = isIIT ? advRank(profile, false) : profile.crl;
    } else if (seat === prefs.category) {
      rank = isIIT ? advRank(profile, true) : profile.categoryRank;
    } else if (prefs.pwd && seat === PWD_MAP[prefs.category] && prefs.pwdRank) {
      const pr = Number(prefs.pwdRank);
      rank = { best: pr, mid: pr, worst: pr };
    } else continue;
    if (!rank) continue; // e.g. IIT rows without an Advanced rank

    const p = chance(rank, ref, close && closePrev ? closePrev : null);
    out.push({
      inst: inst.short || inst.name,
      instFull: inst.name,
      type: inst.type,
      state: inst.state,
      program: prog[1],
      degree: prog[2],
      years: prog[3],
      quota,
      seat,
      gender,
      open,
      close: ref,
      closeR1,
      closePrev,
      closeYear: close ? years.latest : years.prev,
      trend: close && closePrev ? close / closePrev - 1 : null,
      p,
      band: band(p),
    });
  }
  out.sort((a, b) => b.p - a.p || a.close - b.close);
  return out;
}

function advRank(profile, category) {
  if (!profile.advanced) return null;
  const r = category ? profile.advanced.cat : profile.advanced.crl;
  if (!r) return null;
  return { best: r, mid: r, worst: r };
}

/**
 * NEET college chances from MCC allotment data (closing rank of the round we have).
 * prefs: { category ("Open","OBC","SC","ST","EWS"), pwd, homeState, courses: ["MBBS","BDS"], deemed: bool }
 */
export function neetChances(profile, prefs, mcc) {
  const out = [];
  const myCats = new Set(["Open", prefs.category]);
  if (prefs.pwd) { myCats.add("Open PwD"); myCats.add(`${prefs.category} PwD`); }
  for (const [ii, course, quota, cat, open, close, allotted] of mcc.rows) {
    if (!prefs.courses.includes(course)) continue;
    if (!myCats.has(cat)) continue;
    if (quota === "DEEMED" && !prefs.deemed) continue;
    if ((quota === "DU" || quota === "IPU") && prefs.homeState !== "Delhi") continue;
    const inst = mcc.institutes[ii];
    // Round-1 closing ranks understate later rounds, so the cutoff itself carries more uncertainty.
    const p = chance(profile.air, close, null);
    out.push({ inst: inst.name, instFull: inst.full, state: inst.state, course, quota, seat: cat, open, close, allotted, p, band: band(p) });
  }
  out.sort((a, b) => b.p - a.p || a.close - b.close);
  return out;
}

/** How many Safe + Likely options open up if the rank improves by a factor. */
export function whatIf(listFn, factors) {
  return factors.map((f) => {
    const list = listFn(f);
    return { factor: f, safe: list.filter((x) => x.band === "safe").length, likely: list.filter((x) => x.band === "likely").length };
  });
}

export function scaleRank(r, f) {
  return { best: Math.max(1, round(r.best * f)), mid: Math.max(1, round(r.mid * f)), worst: Math.max(1, round(r.worst * f)) };
}
